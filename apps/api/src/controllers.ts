import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  ServiceUnavailableException,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { createHash, createHmac, randomUUID } from "crypto";
import { findUploadReceipt, uploadReceipt } from "./upload-receipt";
import {
  resolvedMetadataWhere,
  rejectDuplicate,
  type DocumentFilters,
} from "./document-management";
import { basename, extname } from "path";
import { createConnection } from "net";
import { ApiConsumes, ApiTags } from "@nestjs/swagger";
import { register } from "prom-client";
import { DocumentStatus, Prisma } from "@prisma/client";
import type { Response } from "express";
import type { IsmsRequest } from "./types";
import {
  AdminOnly,
  isAdminIdentity,
  isModeratorIdentity,
  moderatorCan,
} from "./security";
import { PrismaService } from "./prisma.service";
import { AuthorizationService, type Permission } from "./authorization.service";
import { ImportCertificateDto } from "./certificate.dto";
import {
  AccessRuleDto,
  AccessRuleBulkDto,
  AccessSimulationDto,
  AccessSnapshotDto,
  AnnualIncidentReportDto,
  CategoryDto,
  DirectoryConnectionDto,
  DocumentCategoryAssignmentDto,
  DirectoryGroupDto,
  DocumentMetadataDto,
  DocumentStatusDto,
  ExternalDocumentDto,
  SensitivityDto,
  ExternalLinkDto,
  ImportDirectoryGroupDto,
  LocalePreferenceDto,
  SpaceDto,
  SpaceOwnerDto,
} from "./admin.dto";
import { AuditService } from "./audit.service";
import { validateArticleUrl } from "./articles.controller";
import { createExternalDocument } from "./external-documents";
import { canonicalDocumentSlug } from "./document-slug";
import {
  activeShareWhere,
  assertCanMarkSensitive,
  sensitiveDocumentAccess,
  normalizeIdentity,
} from "./sensitive-sharing";
import { validateBrandingLogo } from "./branding.controller";
import { StorageService } from "./storage.service";
import { AntivirusService } from "./antivirus.service";
import { CryptoService } from "./crypto.service";
import { DirectoryService } from "./directory.service";
import { parseCaCertificates } from "./certificate.parser";
import { validateDirectoryHosts } from "./directory-host";
import { WatermarkService } from "./watermark.service";
import { compareDocumentVersions } from "./document-diff";
import { applyDocumentType } from "./document-types";
import { assertNotLockedByOther } from "./ged.controller";
import { SensitiveApprovalService } from "./sensitive-approval.service";
import { ObservabilityService } from "./observability.service";
import { safeSsoPath } from "./http-security";
import { publishWithReview } from "./publication-review";
import { NotificationService } from "./notification.service";
import { DocumentPublicationDigestDto } from "./document-digest.dto";
import {
  isMipObjectKey,
  isProtectedOffice,
  readMipEnvelope,
  readMipOffice,
  scanMipUpload,
  withMipCapacity,
} from "./mip-reader";

import {
  supportedLanguages,
  validateLanguageSettings,
} from "./language-settings";
import { categoryAllowed, categoryDocumentWhere } from "./category-permissions";

async function prepareVersionComparison(
  prisma: PrismaService,
  storage: StorageService,
  documentId: string,
  locale: string,
  content: Buffer,
  extension: string,
  compare = true,
) {
  const previous = await prisma.documentVersion.findFirst({
    where: { documentId, locale },
    orderBy: { version: "desc" },
    include: {
      storedFile: {
        include: { scans: { orderBy: { scannedAt: "desc" }, take: 1 } },
      },
    },
  });
  // Remote file I/O must not hold a database transaction open.
  const change =
    previous &&
    compare &&
    !isMipObjectKey(previous.storedFile.objectKey) &&
    previous.storedFile.scans[0]?.status === "CLEAN"
      ? await compareDocumentVersions(
          await storage.getBuffer(previous.storedFile.objectKey),
          content,
          extension,
        )
      : {
          details: { added: [], removed: [], modified: [] },
          summary: previous
            ? "Comparison unavailable: antivirus validation required"
            : "Initial version",
        };
  return { previousId: previous?.id, change };
}

// JSON cannot carry BigInt: expose the audit chain position as a string.
const serializeAuditEvent = <T extends { chainIndex: bigint | null }>(
  event: T,
) => ({ ...event, chainIndex: event.chainIndex?.toString() ?? null });

const tcpCheck = (host: string, port: number, timeout = 1200) =>
  new Promise<boolean>((resolve) => {
    const socket = createConnection({ host, port });
    const finish = (result: boolean) => {
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(timeout);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });

export const certificateStatus = (validFrom: Date, validTo: Date) => {
  const now = new Date();
  if (validTo < now) return "expired";
  if (validFrom > now) return "not-yet-valid";
  const days = Math.ceil((validTo.getTime() - now.getTime()) / 86400000);
  if (days <= 90) return "expiring-soon";
  return "valid";
};

const certificateSelection = {
  id: true,
  name: true,
  subject: true,
  issuer: true,
  serialNumber: true,
  fingerprintSha256: true,
  validFrom: true,
  validTo: true,
  createdAt: true,
  updatedAt: true,
} as const;

const accessPermissionKeys = [
  "showMenu",
  "read",
  "search",
  "preview",
  "download",
  "upload",
  "edit",
  "publish",
  "archive",
] as const;

const accessRuleData = (body: AccessRuleDto) => ({
  groupId: body.groupId,
  spaceId: body.spaceId,
  categoryId: body.categoryId || null,
  ...Object.fromEntries(accessPermissionKeys.map((key) => [key, body[key]])),
  validFrom: body.validFrom ? new Date(body.validFrom) : null,
  lifetime: body.lifetime ?? !body.validUntil,
  validUntil:
    (body.lifetime ?? !body.validUntil) || !body.validUntil
      ? null
      : new Date(body.validUntil),
  justification: body.justification?.trim() || null,
});

@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly observability: ObservabilityService,
  ) {}

  @Get("health/live")
  live() {
    return { status: "ok" };
  }

  @Get("health/ready")
  async ready() {
    const checks = {
      postgres: await tcpCheck("postgres", 5432),
      redis: await tcpCheck("redis", 6379),
      documentStorage: await this.storage.healthCheck(),
      clamav: await tcpCheck("clamav", 3310),
    };
    if (Object.values(checks).some((healthy) => !healthy)) {
      throw new ServiceUnavailableException({ status: "error", checks });
    }
    return { status: "ok", checks };
  }

  @Get("health/details")
  @AdminOnly()
  async details() {
    const [lastSync, certificates, storage] = await Promise.all([
      this.prisma.directorySyncJob.findFirst({
        orderBy: { startedAt: "desc" },
      }),
      this.prisma.trustedCaCertificate.findMany({
        select: { id: true, name: true, validFrom: true, validTo: true },
      }),
      this.storage.diskMetrics(),
    ]);
    const usedBytes = Math.max(0, storage.totalBytes - storage.availableBytes);
    return {
      services: {
        postgres: await tcpCheck("postgres", 5432),
        redis: await tcpCheck("redis", 6379),
        documentStorage: await this.storage.healthCheck(),
        clamav: await tcpCheck("clamav", 3310),
      },
      lastDirectorySync: lastSync,
      storage: {
        ...storage,
        usedBytes,
        usedPercent:
          storage.totalBytes > 0
            ? Math.round((usedBytes / storage.totalBytes) * 1000) / 10
            : 0,
      },
      certificates: certificates.map((certificate) => ({
        ...certificate,
        status: certificateStatus(certificate.validFrom, certificate.validTo),
      })),
    };
  }

  @Get("metrics")
  async metrics(@Res() response: Response) {
    await this.observability.collect({
      postgres: await tcpCheck("postgres", 5432),
      redis: await tcpCheck("redis", 6379),
      documentStorage: await this.storage.healthCheck(),
      clamav: await tcpCheck("clamav", 3310),
    });
    response.type(register.contentType).send(await register.metrics());
  }
}

@ApiTags("identity")
@Controller("me")
export class IdentityController {
  constructor(
    private readonly authorization: AuthorizationService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async get(@Req() req: IsmsRequest) {
    const administrator = isAdminIdentity(req.identity.groups);
    const moderator = isModeratorIdentity(req.identity.groups);
    const matchedGroupsPromise =
      !administrator && req.identity.groups.length > 0
        ? this.prisma.directoryGroup.findMany({
            where: {
              active: true,
              OR: req.identity.groups.map((name) => ({
                name: { equals: name, mode: "insensitive" as const },
              })),
            },
            select: { name: true },
            orderBy: { name: "asc" },
          })
        : Promise.resolve([]);
    const [spaces, preference, adminAccount, matchedGroups] = await Promise.all(
      [
        this.authorization.permittedSpaces(req.identity.groups, "showMenu"),
        this.prisma.userPreference.findUnique({
          where: { identity: req.identity.username },
        }),
        this.prisma.adminAccount.findUnique({
          where: { username: req.identity.username },
          select: { primary: true },
        }),
        matchedGroupsPromise,
      ],
    );
    const permissionNames: Permission[] = [
      "showMenu",
      "read",
      "search",
      "preview",
      "download",
      "upload",
      "edit",
      "publish",
      "archive",
    ];
    return {
      username: req.identity.username,
      displayName:
        (administrator && preference?.adminDisplayName) ||
        req.identity.displayName,
      profilePhoto:
        (administrator && preference?.adminProfilePhoto) ||
        req.identity.profilePhoto ||
        null,
      isAdmin: administrator,
      isModerator: moderator,
      primaryAdmin: adminAccount?.primary || false,
      locale: preference?.locale || null,
      preferences: {
        viewMode: preference?.viewMode || "list",
        density: preference?.density || "comfortable",
        textScale: preference?.textScale || 100,
        highContrast: preference?.highContrast || false,
        reducedMotion: preference?.reducedMotion || false,
      },
      authentication: {
        source: req.identity.source,
        ssoConnected: req.identity.source === "trusted-proxy",
        sessionExpiresAt: req.identity.sessionExpiresAt || null,
        loginUrl: safeSsoPath(process.env.SSO_LOGIN_URL),
        logoutUrl:
          req.identity.source === "trusted-proxy"
            ? safeSsoPath(process.env.SSO_LOGOUT_URL)
            : null,
        diagnostics: {
          groupCount: req.identity.groups.length,
          matchedGroups: matchedGroups.map((group) => group.name),
          mappedSpaceCount: spaces.length,
          administrator,
          administratorAccount: administrator,
        },
      },
      spaces: spaces.map(({ accessRules, categories, ...space }) => ({
        ...space,
        categories: categories.map(({ _count, ...category }) => ({
          ...category,
          documentCount: _count.documents,
        })),
        permissions: Object.fromEntries(
          permissionNames.map((permission) => [
            permission,
            administrator ||
              moderatorCan(req.identity.groups, permission) ||
              accessRules.some((rule) => Boolean(rule[permission])),
          ]),
        ),
        accessExplanation: administrator
          ? { type: "administrator", groups: [] }
          : moderator
            ? { type: "moderator", groups: [] }
            : space.ownerGroup &&
                space.ownerGroup.active &&
                req.identity.groups.some(
                  (name) =>
                    name.toLowerCase() === space.ownerGroup!.name.toLowerCase(),
                )
              ? { type: "owner", groups: [space.ownerGroup.name] }
              : {
                  type: "rule",
                  groups: [
                    ...new Set(
                      accessRules
                        .map((rule) => rule.group?.name)
                        .filter((name): name is string => Boolean(name)),
                    ),
                  ],
                },
      })),
    };
  }

  @Put("preferences")
  async preference(@Req() req: IsmsRequest, @Body() body: LocalePreferenceDto) {
    return this.prisma.userPreference.upsert({
      where: { identity: req.identity.username },
      update: { locale: body.locale },
      create: { identity: req.identity.username, locale: body.locale },
    });
  }
}

@ApiTags("documents")
@Controller("documents")
export class DocumentsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly storage: StorageService,
    private readonly antivirus: AntivirusService,
    private readonly audit: AuditService,
    private readonly watermark: WatermarkService,
    private readonly notifications: NotificationService,
  ) {}

  @Get()
  async list(
    @Req() req: IsmsRequest,
    @Query("q") query = "",
    @Query("category") category?: string,
    @Query("categoryId") categoryId?: string,
    @Query("space") space?: string,
    @Query("sort") sort: "recent" | "popular" = "recent",
    @Query("page") pageValue?: string,
    @Query("limit") limitValue = "10",
    @Query("favorites") favorites = "false",
    @Query("format") format = "",
    @Query("locale") documentLocale = "",
    @Query("sensitive") sensitive = "",
    @Query("managed") managed = "false",
    @Query("status") status = "",
    @Query() filters: DocumentFilters = {},
  ) {
    const metadataFilters = await resolvedMetadataWhere(this.prisma, filters);
    const q = query.trim().slice(0, 200);
    const selectedStatus = Object.values(DocumentStatus).find(
      (value) => value === status,
    );
    if (status && !selectedStatus)
      throw new BadRequestException("Invalid document status");
    const requestedPage =
      Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
        ? Math.min(1000000, Number(pageValue))
        : 1;
    const limit =
      Number.isSafeInteger(Number(limitValue)) && Number(limitValue) > 0
        ? Math.min(100, Number(limitValue))
        : 10;
    const paginated = Boolean(pageValue);
    const mimeByFormat: Record<string, string> = {
      pdf: "application/pdf",
      docx: allowedExtensions[".docx"][0],
      xlsx: allowedExtensions[".xlsx"][0],
    };
    const selectedMime = mimeByFormat[format.toLowerCase()];
    const selectedLocale = (supportedLanguages as readonly string[]).includes(
      documentLocale,
    )
      ? documentLocale
      : "";
    const emptyResult = paginated
      ? { items: [], page: 1, limit, total: 0, totalPages: 0 }
      : [];
    const searching = Boolean(q || metadataFilters.length);
    const listingPermission = searching ? "search" : "read";
    const permissionNames = [
      "preview",
      "download",
      "upload",
      "edit",
      "publish",
      "archive",
    ] as const satisfies readonly Permission[];
    const spacesByPermission = await this.authorization.permittedSpacesFor(
      req.identity.groups,
      [listingPermission, ...permissionNames],
    );
    const spaces = spacesByPermission.get(listingPermission)!;
    const permissionEntries = permissionNames.map(
      (permission) =>
        [permission, spacesByPermission.get(permission)!] as const,
    );
    const permissionSpaces = permissionEntries.reduce(
      (result, [permission, records]) => {
        result[permission] = new Set(records.map((item) => item.id));
        return result;
      },
      {} as Record<(typeof permissionNames)[number], Set<string>>,
    );
    const knownSpaces = new Map(
      [...spaces, ...permissionEntries.flatMap(([, records]) => records)].map(
        (item) => [item.id, item],
      ),
    );
    const requestedSpaceIds = new Set(
      [...knownSpaces.values()]
        .filter((item) => !space || item.slug === space)
        .map((item) => item.id),
    );
    const readableSpaceIds = spaces
      .filter((item) => requestedSpaceIds.has(item.id))
      .map((item) => item.id);
    const manageableSpaceIds = new Set(
      ["edit", "publish", "archive"].flatMap((permission) => [
        ...permissionSpaces[permission as keyof typeof permissionSpaces],
      ]),
    );
    const managedSpaceIds = [...manageableSpaceIds].filter(
      (spaceId) =>
        requestedSpaceIds.has(spaceId) &&
        (!searching || readableSpaceIds.includes(spaceId)),
    );
    const visibleSpaceIds = [
      ...new Set([...readableSpaceIds, ...managedSpaceIds]),
    ];
    if (visibleSpaceIds.length === 0 && managed === "true") return emptyResult;
    let selectedCategoryIds: string[] | undefined;
    const categoryIdIsUuid = Boolean(
      categoryId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          categoryId,
        ),
    );
    if (categoryIdIsUuid) {
      const match = await this.prisma.documentCategory.findFirst({
        where: {
          id: categoryId,
          deletedAt: null,
          spaceId: { in: visibleSpaceIds },
        },
        select: { id: true },
      });
      selectedCategoryIds = match ? [match.id] : ["__missing_category__"];
    } else if (category || categoryId) {
      // Legacy links used a slug alone. A slug is only unique within a space,
      // therefore reject ambiguous requests instead of mixing categories.
      const slug = category || categoryId!;
      const matches = await this.prisma.documentCategory.findMany({
        where: {
          slug,
          deletedAt: null,
          spaceId: { in: visibleSpaceIds },
        },
        select: { id: true },
        take: 2,
      });
      if (matches.length > 1)
        throw new BadRequestException(
          "Category slug is ambiguous; use categoryId",
        );
      selectedCategoryIds = matches.length
        ? [matches[0].id]
        : ["__missing_category__"];
    }
    if (
      selectedCategoryIds &&
      selectedCategoryIds[0] !== "__missing_category__"
    ) {
      const categories = await this.prisma.documentCategory.findMany({
        where: { deletedAt: null, spaceId: { in: visibleSpaceIds } },
        select: { id: true, parentId: true },
      });
      const descendants = new Set(selectedCategoryIds);
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of categories) {
          if (
            item.parentId &&
            descendants.has(item.parentId) &&
            !descendants.has(item.id)
          ) {
            descendants.add(item.id);
            changed = true;
          }
        }
      }
      selectedCategoryIds = [...descendants];
    }
    const sqlCategoryScope = (scopes: typeof spaces) => {
      const conditions = scopes
        .filter(({ id }) => requestedSpaceIds.has(id))
        .map((scope) => {
          const categories = scope.aclCategories;
          if (categories === undefined)
            return Prisma.sql`document."spaceId" = ${scope.id}`;
          const categoryRules = [
            ...(scope.aclRoot
              ? [Prisma.sql`document."categoryId" IS NULL`]
              : []),
            ...(categories.length
              ? [
                  Prisma.sql`document."categoryId" IN (${Prisma.join(categories)})`,
                ]
              : []),
          ];
          return categoryRules.length
            ? Prisma.sql`(document."spaceId" = ${scope.id} AND (${Prisma.join(categoryRules, " OR ")}))`
            : Prisma.sql`FALSE`;
        });
      return conditions.length
        ? Prisma.sql`(${Prisma.join(conditions, " OR ")})`
        : Prisma.sql`FALSE`;
    };
    const searchScope = q ? sqlCategoryScope(spaces) : Prisma.empty;
    const manageScope = q
      ? sqlCategoryScope(
          permissionEntries
            .filter(([permission]) =>
              ["edit", "publish", "archive"].includes(permission),
            )
            .flatMap(([, records]) => records),
        )
      : Prisma.empty;
    const previewScope = q
      ? sqlCategoryScope(spacesByPermission.get("preview")!)
      : Prisma.empty;
    const shareScope = activeShareWhere(
      req.identity.username,
      new Date(),
      req.identity.groups,
    );
    const recipients =
      typeof shareScope.recipient === "string"
        ? [shareScope.recipient]
        : shareScope.recipient.in;
    const fullTextMatches = q
      ? await this.prisma.$queryRaw<Array<{ documentId: string }>>(Prisma.sql`
          SELECT document.id AS "documentId"
          FROM "Document" document
          CROSS JOIN LATERAL (SELECT (
            document.sensitive AND document.status = 'PUBLISHED'
            AND EXISTS (
              SELECT 1 FROM "SensitiveShare" share
              WHERE share."documentId" = document.id AND share."revokedAt" IS NULL
                AND (share."expiresAt" IS NULL OR share."expiresAt" > now())
                AND share.recipient IN (${Prisma.join(recipients)})
            ) ${space ? Prisma.sql`AND EXISTS (SELECT 1 FROM "DocumentSpace" space WHERE space.id = document."spaceId" AND space.slug = ${space} AND space."deletedAt" IS NULL)` : Prisma.empty}
          ) AS allowed) named_share
          WHERE document."deletedAt" IS NULL
            AND (${managed === "true" ? Prisma.sql`${searchScope} AND ${manageScope}` : Prisma.sql`named_share.allowed OR (${searchScope} AND (document.status = 'PUBLISHED' OR ${manageScope}))`})
            AND (NOT document.sensitive OR ${manageScope} OR named_share.allowed)
            ${selectedCategoryIds?.length ? Prisma.sql`AND document."categoryId" IN (${Prisma.join(selectedCategoryIds)})` : Prisma.empty}
            ${selectedStatus ? Prisma.sql`AND document.status::text = ${selectedStatus}` : Prisma.empty}
            AND (
              document.slug ILIKE ${`%${q}%`}
              OR EXISTS (
                SELECT 1 FROM "DocumentTranslation" translation
                WHERE translation."documentId" = document.id AND (
                  to_tsvector('simple', coalesce(translation."title", '') || ' ' || coalesce(translation."description", ''))
                    @@ websearch_to_tsquery('simple', ${q})
                  OR translation."title" ILIKE ${`%${q}%`}
                  OR coalesce(translation."description", '') ILIKE ${`%${q}%`}
                )
              )
              OR ((named_share.allowed OR ${previewScope}) AND EXISTS (
                SELECT 1
                FROM "DocumentVersion" version
                JOIN "DocumentVersionContent" content ON content."versionId" = version.id
                JOIN "StoredFile" file ON file.id = version."storedFileId"
                WHERE version."documentId" = document.id AND content.status = 'DONE' AND file."purgedAt" IS NULL
                  AND (SELECT scan.status FROM "AntivirusScan" scan WHERE scan."storedFileId" = file.id ORDER BY scan."scannedAt" DESC LIMIT 1) = 'CLEAN'
                  ${selectedLocale ? Prisma.sql`AND version.locale = ${selectedLocale}` : Prisma.empty}
                  AND content."searchVector" @@ websearch_to_tsquery('french', ${q})
                  AND version.version = (
                    SELECT max(latest.version) FROM "DocumentVersion" latest
                    WHERE latest."documentId" = version."documentId" AND latest.locale = version.locale
                  )
              ))
              OR EXISTS (SELECT 1 FROM jsonb_each_text(CASE WHEN jsonb_typeof(document.metadata) = 'object' THEN document.metadata ELSE '{}'::jsonb END) AS field WHERE field.key ILIKE ${`%${q}%`} OR field.value ILIKE ${`%${q}%`})
            )
          ORDER BY document."updatedAt" DESC, document.id
          LIMIT 500
        `)
      : [];
    if (q && fullTextMatches.length === 0) return emptyResult;
    const where: Prisma.DocumentWhereInput = {
      deletedAt: null,
      AND: [
        ...metadataFilters,
        ...(selectedLocale && !selectedMime
          ? [
              {
                OR: [
                  { versions: { some: { locale: selectedLocale } } },
                  {
                    externalUrl: { not: null },
                    versions: { none: {} },
                    translations: { some: { locale: selectedLocale } },
                  },
                ],
              },
            ]
          : []),
        {
          OR: [
            { sensitive: false },
            {
              OR: permissionEntries
                .filter(([permission]) =>
                  ["edit", "publish", "archive"].includes(permission),
                )
                .map(([, records]) => categoryDocumentWhere(records)),
            },
            {
              sensitive: true,
              status: "PUBLISHED",
              sensitiveShares: {
                some: activeShareWhere(
                  req.identity.username,
                  new Date(),
                  req.identity.groups,
                ),
              },
            },
          ],
        },
      ],
      ...(selectedStatus ? { status: selectedStatus } : {}),
      OR:
        managed === "true"
          ? [
              {
                spaceId: { in: managedSpaceIds },
                AND: [
                  {
                    OR: permissionEntries
                      .filter(([permission]) =>
                        ["edit", "publish", "archive"].includes(permission),
                      )
                      .map(([, records]) => categoryDocumentWhere(records)),
                  },
                ],
              },
            ]
          : [
              {
                status: "PUBLISHED",
                sensitive: true,
                sensitiveShares: {
                  some: activeShareWhere(
                    req.identity.username,
                    new Date(),
                    req.identity.groups,
                  ),
                },
                ...(space ? { space: { slug: space, deletedAt: null } } : {}),
              },
              {
                status: "PUBLISHED",
                spaceId: { in: readableSpaceIds },
                AND: [categoryDocumentWhere(spaces)],
              },
              {
                spaceId: { in: managedSpaceIds },
                AND: [
                  {
                    OR: permissionEntries
                      .filter(([permission]) =>
                        ["edit", "publish", "archive"].includes(permission),
                      )
                      .map(([, records]) => categoryDocumentWhere(records)),
                  },
                  ...(searching ? [categoryDocumentWhere(spaces)] : []),
                ],
              },
            ],
      ...(q
        ? { id: { in: fullTextMatches.map((match) => match.documentId) } }
        : {}),
      ...(selectedCategoryIds
        ? { categoryId: { in: selectedCategoryIds } }
        : {}),
      ...(favorites === "true"
        ? { favorites: { some: { identity: req.identity.username } } }
        : {}),
      ...(sensitive === "true" || sensitive === "false"
        ? { sensitive: sensitive === "true" }
        : {}),
      ...(format.toLowerCase() === "link"
        ? { externalUrl: { not: null }, versions: { none: {} } }
        : {}),
      ...(selectedMime
        ? {
            versions: {
              some: {
                ...(selectedLocale ? { locale: selectedLocale } : {}),
                ...(selectedMime
                  ? { storedFile: { mimeType: selectedMime } }
                  : {}),
              },
            },
          }
        : {}),
    };
    const total = await this.prisma.document.count({ where });
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(1, totalPages));
    const documents = await this.prisma.document.findMany({
      where,
      select: {
        id: true,
        slug: true,
        metadata: true,
        externalUrl: true,
        status: true,
        suppressEmailNotifications: true,
        sensitive: true,
        watermarkPosition: true,
        sensitiveShares: {
          where: activeShareWhere(
            req.identity.username,
            new Date(),
            req.identity.groups,
          ),
          select: { id: true },
          take: 1,
        },
        publishedAt: true,
        updatedAt: true,
        viewCount: true,
        downloadCount: true,
        space: {
          select: { id: true, slug: true, nameFr: true, nameEn: true },
        },
        category: {
          select: { id: true, slug: true, nameFr: true, nameEn: true },
        },
        translations: {
          select: { locale: true, title: true, description: true },
        },
        versions: {
          select: {
            id: true,
            locale: true,
            version: true,
            versionMajor: true,
            versionMinor: true,
            createdAt: true,
            changeSummary: true,
            changeDetails: true,
            storedFile: {
              select: {
                mimeType: true,
                originalName: true,
                size: true,
                sha256: true,
              },
            },
          },
          orderBy: { version: "desc" },
          ...(managed === "true" ? { take: 1 } : {}),
        },
        reviews: {
          where: { status: "APPROVED", decidedAt: { not: null } },
          select: {
            id: true,
            owner: true,
            reviewer: true,
            approver: true,
            decisionComment: true,
            decidedBy: true,
            decidedAt: true,
            dueAt: true,
            version: { select: { locale: true, version: true } },
          },
          orderBy: { decidedAt: "desc" },
          take: 5,
        },
        favorites: {
          where: { identity: req.identity.username },
          select: { identity: true },
          take: 1,
        },
      },
      orderBy:
        sort === "popular"
          ? [
              { viewCount: "desc" },
              { downloadCount: "desc" },
              { publishedAt: "desc" },
              { id: "asc" },
            ]
          : [{ publishedAt: "desc" }, { id: "asc" }],
      skip: paginated ? (page - 1) * limit : undefined,
      take: paginated ? limit : 100,
    });
    const items = documents.map((document) => {
      let permissions = Object.fromEntries(
        permissionEntries.map(([permission, records]) => [
          permission,
          categoryAllowed(
            records.find((space) => space.id === document.space.id),
            document.category?.id,
          ),
        ]),
      );
      if (
        document.sensitive &&
        !permissions.edit &&
        !permissions.publish &&
        !permissions.archive
      ) {
        permissions = Object.fromEntries(
          permissionNames.map((permission) => [
            permission,
            permission === "preview" &&
              Boolean(document.sensitiveShares?.length),
          ]),
        );
      }
      return {
        ...document,
        sensitiveShares: undefined,
        // The link is the content: only readers allowed to preview receive it.
        externalUrl: permissions.preview ? document.externalUrl : null,
        favorite: document.favorites.length > 0,
        permissions,
        versions: document.versions.map((version) => ({
          ...version,
          storedFile: {
            ...version.storedFile,
            size: version.storedFile.size.toString(),
          },
        })),
        favorites: undefined,
      };
    });
    return paginated
      ? {
          items,
          page,
          limit,
          total,
          totalPages,
        }
      : items;
  }

  @Post(":id/favorite")
  async addFavorite(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        spaceId: true,
        categoryId: true,
        status: true,
        sensitive: true,
      },
    });
    const sensitiveAccess = document?.sensitive
      ? await sensitiveDocumentAccess(
          this.prisma,
          this.authorization,
          req,
          document,
        )
      : null;
    const allowed = sensitiveAccess
      ? sensitiveAccess.manage || sensitiveAccess.shared
      : document
        ? document.status === "PUBLISHED"
          ? await this.authorization.can(
              req.identity.groups,
              document.spaceId,
              "read",
              document.categoryId ?? null,
            )
          : await this.canManageDocument(
              req,
              document.spaceId,
              document.categoryId ?? null,
            )
        : false;
    if (!document || !allowed) throw new NotFoundException();
    await this.prisma.userFavorite.upsert({
      where: {
        identity_documentId: {
          identity: req.identity.username,
          documentId: document.id,
        },
      },
      update: {},
      create: { identity: req.identity.username, documentId: document.id },
    });
    return { favorite: true };
  }

  @Delete(":id/favorite")
  async removeFavorite(@Req() req: IsmsRequest, @Param("id") id: string) {
    await this.prisma.userFavorite.deleteMany({
      where: { identity: req.identity.username, documentId: id },
    });
    return { favorite: false };
  }

  @Post("publication-digest")
  async publicationDigest(
    @Req() req: IsmsRequest,
    @Body() body: DocumentPublicationDigestDto,
  ) {
    if (
      !isAdminIdentity(req.identity.groups) &&
      !isModeratorIdentity(req.identity.groups)
    )
      throw new NotFoundException();
    const documents = await this.prisma.document.findMany({
      where: {
        id: { in: body.documentIds },
        status: "PUBLISHED",
        deletedAt: null,
        suppressEmailNotifications: true,
        space: { deletedAt: null },
      },
      select: { id: true, spaceId: true, categoryId: true },
    });
    if (documents.length !== body.documentIds.length)
      throw new NotFoundException();
    for (const document of documents)
      if (
        !(await this.authorization.can(
          req.identity.groups,
          document.spaceId,
          "publish",
          document.categoryId,
        ))
      )
        throw new NotFoundException();
    const documentIds = documents.map((document) => document.id).sort();
    const batchId = createHash("sha256")
      .update(JSON.stringify([req.identity.username, documentIds]))
      .digest("hex");
    try {
      await this.notifications.enqueue(
        {
          action: "document.publication.digest",
          resource: `document-batch:${batchId}`,
          documentIds,
          actor: req.identity.username,
          at: new Date().toISOString(),
        },
        `publication-digest-${batchId}`,
      );
    } catch {
      throw new ServiceUnavailableException(
        "Unable to queue the publication summary; retry the same batch",
      );
    }
    await this.audit.record(
      req,
      "document.publication.digest",
      `document-batch:${batchId}`,
      "success",
      { documentIds },
      { notify: false },
    );
    return { queued: true, documents: documentIds.length };
  }

  @Post("external")
  async createExternal(
    @Req() req: IsmsRequest,
    @Body() body: ExternalDocumentDto,
  ) {
    if (
      !(await this.authorization.can(
        req.identity.groups,
        body.spaceId,
        "upload",
        body.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    return createExternalDocument(this.prisma, this.audit, req, body);
  }

  @Post("upload")
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    }),
  )
  async upload(
    @Req() req: IsmsRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, string>,
  ) {
    if (!file) throw new BadRequestException("A file is required");
    if (!(supportedLanguages as readonly string[]).includes(body.locale))
      throw new BadRequestException("Unsupported document language");
    if (!body.spaceId || !body.title?.trim())
      throw new BadRequestException("spaceId and title are required");
    const sensitive = body.sensitive === "true";
    const suppressEmailNotifications =
      body.suppressEmailNotifications === "true";
    const watermarkPosition = parseWatermarkPosition(body.watermarkPosition);
    const existing = body.documentId
      ? await this.prisma.document.findFirst({
          where: { id: body.documentId, deletedAt: null },
          select: {
            id: true,
            spaceId: true,
            categoryId: true,
            sensitive: true,
          },
        })
      : null;
    if (body.documentId && !existing) throw new NotFoundException();
    if (existing && existing.spaceId !== body.spaceId)
      throw new BadRequestException(
        "A version must remain in its document space",
      );
    if (existing)
      await assertNotLockedByOther(
        this.prisma,
        existing.id,
        req.identity.username,
      );
    const requiredPermission: Permission = existing ? "edit" : "upload";
    if (
      !(await this.authorization.can(
        req.identity.groups,
        body.spaceId,
        requiredPermission,
        existing ? existing.categoryId : body.categoryId || null,
      ))
    )
      throw new NotFoundException();
    const extension = extname(file.originalname).toLowerCase();
    const protectedOffice = isProtectedOffice(file.buffer, extension);
    if (sensitive || existing?.sensitive)
      await assertCanMarkSensitive(this.prisma, req);
    assertSensitiveFormat(sensitive || !!existing?.sensitive, extension);
    if (
      !allowedExtensions[extension]?.includes(file.mimetype) ||
      (!magicMatches(file.buffer, extension) && !protectedOffice)
    )
      throw new BadRequestException(
        "File extension, MIME type and content are inconsistent",
      );
    const [space, category] = await Promise.all([
      this.prisma.documentSpace.findFirst({
        where: { id: body.spaceId, deletedAt: null },
      }),
      body.categoryId
        ? this.prisma.documentCategory.findFirst({
            where: {
              id: body.categoryId,
              spaceId: body.spaceId,
              deletedAt: null,
            },
          })
        : Promise.resolve(null),
    ]);
    if (!space || (body.categoryId && !category))
      throw new BadRequestException("Invalid space or category");
    const receipt = uploadReceipt(req.identity.username, body, file);
    const previousUpload = await findUploadReceipt(this.prisma, receipt);
    if (previousUpload) return previousUpload.document;
    const sha256 = createHash("sha256").update(file.buffer).digest("hex");
    if (!existing) {
      const scopes = await this.authorization.permittedSpaces(
        req.identity.groups,
        "edit",
      );
      await rejectDuplicate(this.prisma, sha256, categoryDocumentWhere(scopes));
    }
    let replayed = false;
    const scan = protectedOffice
      ? await scanMipUpload(
          req,
          file.buffer,
          extension,
          sensitive || !!existing?.sensitive,
          this.antivirus,
        )
      : await this.antivirus.scan(file.buffer);
    const documentId = existing?.id || randomUUID();
    const objectKey = await this.storage.uploadKey(
      `${scan.status === "CLEAN" ? "documents" : "quarantine"}/${documentId}/${body.locale}/${protectedOffice ? "mip-" : ""}${randomUUID()}${extension}`,
      body.storageTargetId,
    );
    const comparison = await prepareVersionComparison(
      this.prisma,
      this.storage,
      documentId,
      body.locale,
      file.buffer,
      extension,
      scan.status === "CLEAN" && !protectedOffice,
    );
    await this.storage.putObject(objectKey, file.buffer, {
      "Content-Type": file.mimetype,
      "X-Amz-Meta-Sha256": sha256,
    });
    const result = await this.prisma
      .$transaction(async (tx) => {
        if (!existing) {
          await tx.document.create({
            data: {
              id: documentId,
              slug: canonicalDocumentSlug(body.title.trim(), documentId),
              spaceId: body.spaceId,
              categoryId: body.categoryId || null,
              sensitive,
              ...(sensitive
                ? {
                    sensitiveShares: {
                      create: {
                        recipient: normalizeIdentity(req.identity.username),
                        createdBy: req.identity.username,
                        expiresAt: null,
                      },
                    },
                  }
                : {}),
              watermarkPosition,
              suppressEmailNotifications,
              status: scan.status === "CLEAN" ? "DRAFT" : "QUARANTINED",
            },
          });
        }
        const latest = await tx.documentVersion.findFirst({
          where: { documentId, locale: body.locale },
          orderBy: { version: "desc" },
          include: { storedFile: true },
        });
        if (latest?.id !== comparison.previousId)
          throw new ConflictException(
            "Another version was uploaded; refresh and retry",
          );
        if (existing)
          await tx.document.update({
            where: { id: documentId },
            data: {
              suppressEmailNotifications,
              status: scan.status === "CLEAN" ? "DRAFT" : "QUARANTINED",
            },
          });
        const automatedChange = comparison.change;
        const storedFile = await tx.storedFile.create({
          data: {
            objectKey,
            originalName: basename(file.originalname).replace(/[\r\n]/g, "_"),
            mimeType: file.mimetype,
            size: BigInt(file.size),
            sha256,
            scans: {
              create: {
                status: scan.status,
                signature: "signature" in scan ? scan.signature : null,
                scannedAt: new Date(),
              },
            },
          },
        });
        await tx.documentVersion.create({
          data: {
            ...(receipt ? { id: receipt.id } : {}),
            documentId,
            locale: body.locale,
            version: (latest?.version || 0) + 1,
            // Drafts are minor versions until publication makes them major.
            versionMajor: latest?.versionMajor ?? 0,
            versionMinor: (latest?.versionMinor ?? 0) + 1,
            storedFileId: storedFile.id,
            changeSummary:
              body.changeSummary?.trim() || automatedChange.summary,
            changeDetails: {
              ...automatedChange.details,
              ...(receipt ? { uploadRequestHash: receipt.fingerprint } : {}),
            },
          },
        });
        await tx.documentTranslation.upsert({
          where: { documentId_locale: { documentId, locale: body.locale } },
          update: {
            title: body.title.trim(),
            ...(body.description !== undefined
              ? { description: body.description?.trim() || null }
              : {}),
          },
          create: {
            documentId,
            locale: body.locale,
            title: body.title.trim(),
            description: body.description?.trim() || null,
          },
        });
        return tx.document.findUnique({
          where: { id: documentId },
          include: { translations: true, versions: true },
        });
      })
      .catch(async (error) => {
        const completed = await findUploadReceipt(this.prisma, receipt);
        if (completed) {
          if (completed.objectKey !== objectKey)
            await this.storage.removeObject(objectKey).catch(() => undefined);
          replayed = true;
          return completed.document;
        }
        await this.storage.removeObject(objectKey).catch(() => undefined);
        throw error;
      });
    if (!replayed)
      await this.audit.record(
        req,
        existing ? "document.version.upload" : "document.upload",
        `document:${documentId}`,
        scan.status === "CLEAN" ? "success" : "failure",
        {
          locale: body.locale,
          scanStatus: scan.status,
          size: file.size,
          sha256,
          notificationSuppressed: suppressEmailNotifications,
        },
        { notify: !suppressEmailNotifications },
      );
    return result;
  }

  // Adds, changes or removes the external link (and its small image) of a document.
  @Put(":id/external-link")
  async setExternalLink(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: ExternalLinkDto,
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: {
        spaceId: true,
        categoryId: true,
        externalUrl: true,
        thumbnail: true,
      },
    });
    const allowed =
      document &&
      (await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        document.categoryId ?? null,
      ));
    if (!document || !allowed) throw new NotFoundException();
    const url = body.url ? validateArticleUrl(body.url) : null;
    // Without a link there is no image; an omitted image keeps the current one.
    const thumbnail = !url
      ? null
      : body.thumbnail === undefined
        ? document.thumbnail
        : validateBrandingLogo(body.thumbnail, "thumbnail");
    await this.prisma.document.update({
      where: { id },
      data: { externalUrl: url, thumbnail },
    });
    await this.audit.record(
      req,
      "document.external-link.update",
      `document:${id}`,
      "success",
      { linked: Boolean(url) },
    );
    return { externalUrl: url };
  }

  // Marks an existing document as sensitive (or not). Only designated users may.
  @Put(":id/sensitivity")
  async setSensitivity(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: SensitivityDto,
  ) {
    await assertCanMarkSensitive(this.prisma, req);
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        spaceId: true,
        categoryId: true,
        sensitive: true,
        status: true,
        watermarkPosition: true,
        externalUrl: true,
        versions: {
          select: { storedFile: { select: { originalName: true } } },
        },
      },
    });
    const allowed =
      document &&
      (await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        document.categoryId ?? null,
      ));
    if (!document || !allowed) throw new NotFoundException();
    const position = parseWatermarkPosition(body.watermarkPosition);
    if (body.sensitive === document.sensitive)
      return { sensitive: body.sensitive };
    if (body.sensitive) {
      for (const version of document.versions)
        assertSensitiveFormat(
          true,
          extname(version.storedFile.originalName).toLowerCase(),
        );
    }
    await this.prisma.document.update({
      where: { id },
      data: {
        sensitive: body.sensitive,
        ...(body.sensitive ? { watermarkPosition: position } : {}),
      },
    });
    try {
      if (body.sensitive && document.status === "PUBLISHED")
        await this.watermark.prepareForPublication(id);
    } catch (error) {
      await this.prisma.document.update({
        where: { id },
        data: { sensitive: document.sensitive },
      });
      throw error;
    }
    // Named shares only make sense for a sensitive document.
    if (!body.sensitive)
      await this.prisma.sensitiveShare.updateMany({
        where: { documentId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    await this.audit.record(
      req,
      "document.sensitivity.update",
      `document:${id}`,
      "success",
      { sensitive: body.sensitive },
    );
    return { sensitive: body.sensitive };
  }

  @Put(":id/metadata")
  async updateMetadata(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: DocumentMetadataDto,
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        spaceId: true,
        categoryId: true,
        updatedAt: true,
        metadata: true,
        externalUrl: true,
        _count: { select: { versions: true } },
        translations: {
          where: { locale: body.locale },
          select: { title: true, description: true },
        },
      },
    });
    if (
      !document ||
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        document.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    if (body.categoryId) {
      const category = await this.prisma.documentCategory.findFirst({
        where: {
          id: body.categoryId,
          spaceId: document.spaceId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!category)
        throw new BadRequestException(
          "Invalid category for this document space",
        );
    }
    if (
      body.categoryId !== undefined &&
      (body.categoryId || null) !== (document.categoryId || null) &&
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        body.categoryId || null,
      ))
    )
      throw new NotFoundException();
    const version = body.versionId
      ? await this.prisma.documentVersion.findFirst({
          where: { id: body.versionId, documentId: id },
          select: { id: true, locale: true, version: true },
        })
      : null;
    if (body.versionId && !version)
      throw new BadRequestException("Invalid document version");
    if (version && version.locale !== body.locale) {
      const duplicate = await this.prisma.documentVersion.findFirst({
        where: {
          documentId: id,
          locale: body.locale,
          version: version.version,
          id: { not: version.id },
        },
        select: { id: true },
      });
      if (duplicate)
        throw new ConflictException(
          "This document version already exists in the selected language",
        );
    }
    const title = body.title.trim();
    const description = body.description?.trim() || null;
    const existing = document.translations[0];
    const previousMetadata = (document.metadata || {}) as Record<
      string,
      unknown
    >;
    const fieldChanges =
      body.metadata === undefined
        ? { added: [], modified: [], removed: [] }
        : {
            added: Object.keys(body.metadata).filter(
              (key) => !Object.hasOwn(previousMetadata, key),
            ),
            modified: Object.keys(body.metadata).filter(
              (key) =>
                Object.hasOwn(previousMetadata, key) &&
                previousMetadata[key] !== body.metadata![key],
            ),
            removed: Object.keys(previousMetadata).filter(
              (key) => !Object.hasOwn(body.metadata!, key),
            ),
          };
    const customFieldsChanged = Object.values(fieldChanges).some(
      (keys) => keys.length > 0,
    );
    const metadataChanged =
      !existing ||
      existing.title !== title ||
      existing.description !== description ||
      customFieldsChanged ||
      Boolean(version && version.locale !== body.locale);
    const categoryChanged =
      body.categoryId !== undefined && body.categoryId !== document.categoryId;
    const linkOnly = Boolean(
      document.externalUrl && document._count.versions === 0,
    );
    let removedLinkLanguages = 0;
    const documentUpdatedAt = new Date(
      Math.max(Date.now(), document.updatedAt.getTime() + 1),
    );
    const translation = await this.prisma.$transaction(async (tx) => {
      const metadata =
        body.metadata !== undefined
          ? await applyDocumentType(tx, body.metadata)
          : undefined;
      const changed = await tx.document.updateMany({
        where: {
          id,
          deletedAt: null,
          updatedAt: body.expectedUpdatedAt
            ? new Date(body.expectedUpdatedAt)
            : document.updatedAt,
        },
        data: {
          updatedAt: documentUpdatedAt,
          ...(categoryChanged ? { categoryId: body.categoryId || null } : {}),
          ...(metadata !== undefined ? { metadata } : {}),
        },
      });
      if (changed.count !== 1)
        throw new ConflictException({
          code: "DOCUMENT_CHANGED",
          message: "Document changed; reopen the editor before saving",
        });
      if (version && version.locale !== body.locale)
        await tx.documentVersion.update({
          where: { id: version.id },
          data: { locale: body.locale },
        });
      if (linkOnly) {
        const removed = await tx.documentTranslation.deleteMany({
          where: { documentId: id, locale: { not: body.locale } },
        });
        removedLinkLanguages = removed.count;
      }
      return tx.documentTranslation.upsert({
        where: { documentId_locale: { documentId: id, locale: body.locale } },
        update: { title, description },
        create: { documentId: id, locale: body.locale, title, description },
      });
    });
    await this.audit.record(
      req,
      categoryChanged && !metadataChanged && !removedLinkLanguages
        ? "document.category.update"
        : "document.metadata.update",
      `document:${id}`,
      "success",
      {
        locale: body.locale,
        fields: [
          existing?.title !== title ? "title" : "",
          existing?.description !== description ? "description" : "",
          (version && version.locale !== body.locale) || removedLinkLanguages
            ? "language"
            : "",
          categoryChanged ? "category" : "",
        ].filter(Boolean),
        versionId: version?.id,
        previousLocale: version?.locale,
        ...(removedLinkLanguages ? { removedLinkLanguages } : {}),
        categoryId: body.categoryId,
        ...(categoryChanged ? { previousCategoryId: document.categoryId } : {}),
        ...(customFieldsChanged ? { metadataFields: fieldChanges } : {}),
      },
    );
    return { ...translation, documentUpdatedAt };
  }

  @Get(":id/categories")
  async editableCategories(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: { spaceId: true, categoryId: true },
    });
    if (
      !document ||
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        document.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    const scopes = await this.authorization.permittedSpacesFor(
      req.identity.groups,
      ["edit"],
    );
    const scope = scopes
      .get("edit")
      ?.find((space) => space.id === document.spaceId);
    if (!scope) return [];
    return this.prisma.documentCategory.findMany({
      where: {
        spaceId: document.spaceId,
        deletedAt: null,
        ...(scope?.aclCategories ? { id: { in: scope.aclCategories } } : {}),
      },
      select: { id: true, parentId: true, nameFr: true, nameEn: true },
      orderBy: { nameFr: "asc" },
    });
  }

  @Put(":id/category")
  async updateCategory(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: DocumentCategoryAssignmentDto,
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, spaceId: true, categoryId: true },
    });
    if (
      !document ||
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        document.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    if (body.categoryId) {
      const category = await this.prisma.documentCategory.findFirst({
        where: {
          id: body.categoryId,
          spaceId: document.spaceId,
          deletedAt: null,
        },
        select: { id: true },
      });
      if (!category)
        throw new BadRequestException(
          "Invalid category for this document space",
        );
    }
    if (
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "edit",
        body.categoryId || null,
      ))
    )
      throw new NotFoundException();
    const updated = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.document.updateMany({
        where: {
          id,
          deletedAt: null,
          spaceId: document.spaceId,
          categoryId: document.categoryId,
        },
        data: { categoryId: body.categoryId || null },
      });
      if (changed.count !== 1)
        throw new ConflictException("Document changed; refresh and retry");
      const result = await tx.document.findFirst({
        where: { id },
        select: { id: true, categoryId: true },
      });
      if (!result) throw new NotFoundException();
      return result;
    });
    await this.audit.record(
      req,
      "document.category.update",
      `document:${id}`,
      "success",
      { before: document.categoryId, after: updated.categoryId },
    );
    return updated;
  }

  @Post(":id/publish")
  async userPublish(@Req() req: IsmsRequest, @Param("id") id: string) {
    return this.transition(req, id, "publish", "PUBLISHED");
  }

  @Post(":id/archive")
  async userArchive(@Req() req: IsmsRequest, @Param("id") id: string) {
    return this.transition(req, id, "archive", "ARCHIVED");
  }

  @Post(":id/restore")
  async userRestore(@Req() req: IsmsRequest, @Param("id") id: string) {
    return this.transition(req, id, "archive", "DRAFT");
  }

  private async transition(
    req: IsmsRequest,
    id: string,
    permission: "publish" | "archive",
    status: "PUBLISHED" | "ARCHIVED" | "DRAFT",
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      include: {
        versions: { include: { storedFile: { include: { scans: true } } } },
        favorites: { select: { identity: true } },
        translations: { select: { title: true, locale: true } },
      },
    });
    if (
      !document ||
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        permission,
        document.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    if (status === "DRAFT" && document.status !== "ARCHIVED")
      throw new ConflictException("Only archived documents can be restored");
    if (
      status === "PUBLISHED" &&
      ((document.versions.length === 0 && !document.externalUrl) ||
        document.versions.some(
          (version) =>
            !version.storedFile.scans.some((scan) => scan.status === "CLEAN"),
        ))
    )
      throw new ConflictException(
        "Every document version must pass antivirus scanning",
      );
    const distributedFiles =
      status === "PUBLISHED"
        ? await this.watermark.prepareForPublication(document.id)
        : [];
    const publishedAt = new Date();
    const publication =
      status === "PUBLISHED"
        ? await publishWithReview(
            this.prisma,
            id,
            document.versions
              .slice()
              .sort(
                (left, right) =>
                  right.createdAt.getTime() - left.createdAt.getTime(),
              )[0]?.id || null,
            !document.publishedAt,
            publishedAt,
            {
              request: req,
              action: "document.published",
              details: distributedFiles.length
                ? { distributedFiles }
                : undefined,
              notify: !document.suppressEmailNotifications,
            },
          )
        : null;
    const updated =
      publication?.document ||
      (status === "DRAFT"
        ? await this.prisma.$transaction(async (tx) => {
            const restored = await tx.document.updateMany({
              where: {
                id,
                deletedAt: null,
                status: "ARCHIVED",
                spaceId: document.spaceId,
              },
              data: { status: "DRAFT" },
            });
            if (restored.count !== 1)
              throw new ConflictException(
                "Document changed; refresh and retry",
              );
            const result = await tx.document.findFirst({ where: { id } });
            if (!result) throw new NotFoundException();
            return result;
          })
        : await this.prisma.document.update({
            where: { id },
            data: { status },
          }));
    if (publication) {
      for (const event of publication.events) await this.audit.committed(event);
    } else
      await this.audit.record(
        req,
        `document.${status.toLowerCase()}`,
        `document:${id}`,
        "success",
        distributedFiles.length ? { distributedFiles } : undefined,
        { notify: !document.suppressEmailNotifications },
      );
    if (status === "PUBLISHED" && document.favorites.length > 0) {
      await this.prisma.userNotification.createMany({
        data: document.favorites.map(({ identity }) => ({
          identity,
          title: "Document publié ou mis à jour",
          message: "",
          resourceType: "document",
          resourceId: id,
        })),
      });
    }
    return updated;
  }

  @Get(":id")
  async one(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      include: {
        translations: true,
        category: true,
        space: true,
        favorites: {
          where: { identity: req.identity.username },
          select: { identity: true },
          take: 1,
        },
        reviews: {
          where: { status: "APPROVED", decidedAt: { not: null } },
          select: {
            id: true,
            owner: true,
            reviewer: true,
            approver: true,
            decisionComment: true,
            decidedBy: true,
            decidedAt: true,
            dueAt: true,
            version: { select: { locale: true, version: true } },
          },
          orderBy: { decidedAt: "desc" },
          take: 5,
        },
        versions: {
          select: {
            id: true,
            locale: true,
            version: true,
            versionMajor: true,
            versionMinor: true,
            createdAt: true,
            changeSummary: true,
            changeDetails: true,
            storedFile: {
              select: {
                originalName: true,
                mimeType: true,
                size: true,
                sha256: true,
              },
            },
          },
          orderBy: [{ locale: "asc" }, { version: "desc" }],
        },
      },
    });
    const sensitiveAccess = document?.sensitive
      ? await sensitiveDocumentAccess(
          this.prisma,
          this.authorization,
          req,
          document,
        )
      : null;
    const shared = sensitiveAccess?.shared ?? false;
    const canManage =
      document && (document.sensitive || document.status !== "PUBLISHED")
        ? (sensitiveAccess?.manage ??
          (await this.canManageDocument(
            req,
            document.spaceId,
            document.categoryId ?? null,
          )))
        : false;
    const canRead = document
      ? document.sensitive
        ? shared || canManage
        : await this.authorization.can(
            req.identity.groups,
            document.spaceId,
            "read",
            document.categoryId ?? null,
          )
      : false;
    if (
      !document ||
      (document.status === "PUBLISHED" ? !canRead : !canManage)
    ) {
      await this.audit
        .record(req, "authorization.denied", `document:${id}`, "denied")
        .catch(() => undefined);
      throw new NotFoundException();
    }
    await this.prisma.$transaction([
      this.prisma.document.update({
        where: { id },
        data: { viewCount: { increment: 1 } },
      }),
      this.prisma.userDocumentActivity.upsert({
        where: {
          identity_documentId_action: {
            identity: req.identity.username,
            documentId: id,
            action: "view",
          },
        },
        update: { occurredAt: new Date() },
        create: {
          identity: req.identity.username,
          documentId: id,
          action: "view",
        },
      }),
    ]);
    const permissionNames = [
      "preview",
      "download",
      "upload",
      "edit",
      "publish",
      "archive",
    ] as const satisfies readonly Permission[];
    const permissionValues = await Promise.all(
      permissionNames.map((permission) =>
        this.authorization.can(
          req.identity.groups,
          document.spaceId,
          permission,
          document.categoryId ?? null,
        ),
      ),
    );
    const aclPermissions = Object.fromEntries(
      permissionNames.map((permission, index) => [
        permission,
        permissionValues[index],
      ]),
    );
    // A share alone only allows viewing; it never grants download or edit rights.
    const permissions =
      document.sensitive && !canManage
        ? {
            ...Object.fromEntries(permissionNames.map((name) => [name, false])),
            preview: true,
          }
        : aclPermissions;
    return {
      ...document,
      externalUrl: permissions.preview ? document.externalUrl : null,
      thumbnail: undefined,
      favorite: document.favorites.length > 0,
      favorites: undefined,
      permissions,
      versions: document.versions.map((version) => ({
        ...version,
        storedFile: {
          ...version.storedFile,
          size: version.storedFile.size.toString(),
        },
      })),
    };
  }

  @Get(":id/thumbnail")
  async thumbnail(
    @Req() req: IsmsRequest,
    @Res() response: Response,
    @Param("id") id: string,
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null, status: "PUBLISHED" },
      select: {
        id: true,
        spaceId: true,
        categoryId: true,
        status: true,
        sensitive: true,
        thumbnail: true,
      },
    });
    const image = document?.thumbnail
      ? /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/u.exec(
          document.thumbnail,
        )
      : null;
    const sensitiveAccess = document?.sensitive
      ? await sensitiveDocumentAccess(
          this.prisma,
          this.authorization,
          req,
          document,
        )
      : null;
    const allowed =
      document &&
      image &&
      (sensitiveAccess
        ? sensitiveAccess.manage || sensitiveAccess.shared
        : await this.authorization.can(
            req.identity.groups,
            document.spaceId,
            "preview",
            document.categoryId ?? null,
          ));
    if (!allowed || !image) throw new NotFoundException();
    response
      .type(image[1])
      .set({
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": document?.sensitive
          ? "private, no-store"
          : "private, max-age=300",
        "Content-Security-Policy": "default-src 'none'",
      })
      .send(Buffer.from(image[2], "base64"));
  }

  @Get("by-slug/:slug")
  async bySlug(@Req() req: IsmsRequest, @Param("slug") slug: string) {
    const document = await this.prisma.document.findFirst({
      where: { slug, deletedAt: null },
      select: { id: true },
    });
    if (!document) throw new NotFoundException();
    return this.one(req, document.id);
  }

  @Get(":id/content")
  async preview(
    @Req() req: IsmsRequest,
    @Res() response: Response,
    @Param("id") id: string,
    @Query("locale") locale = "fr",
  ) {
    return this.stream(req, response, id, locale, "preview", true);
  }

  @Get(":id/download")
  async download(
    @Req() req: IsmsRequest,
    @Res() response: Response,
    @Param("id") id: string,
    @Query("locale") locale = "fr",
  ) {
    return this.stream(req, response, id, locale, "download", false);
  }

  private async stream(
    req: IsmsRequest,
    response: Response,
    id: string,
    locale: string,
    permission: Permission,
    inline: boolean,
  ) {
    if (!(supportedLanguages as readonly string[]).includes(locale))
      throw new BadRequestException("Unsupported locale");
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        spaceId: true,
        categoryId: true,
        status: true,
        sensitive: true,
        versions: {
          where: { locale },
          orderBy: { version: "desc" },
          take: 1,
          select: {
            id: true,
            storedFile: {
              include: { scans: { orderBy: { scannedAt: "desc" }, take: 1 } },
            },
            distributedStoredFile: true,
          },
        },
      },
    });
    const sensitiveAccess = document?.sensitive
      ? await sensitiveDocumentAccess(
          this.prisma,
          this.authorization,
          req,
          document,
        )
      : null;
    const aclPermission = document
      ? await this.authorization.can(
          req.identity.groups,
          document.spaceId,
          permission,
          document.categoryId ?? null,
        )
      : false;
    const hasRequestedPermission = sensitiveAccess
      ? (sensitiveAccess.manage && aclPermission) ||
        (permission === "preview" && sensitiveAccess.shared)
      : aclPermission;
    const canManage =
      document && document.status !== "PUBLISHED"
        ? await this.canManageDocument(
            req,
            document.spaceId,
            document.categoryId ?? null,
          )
        : false;
    if (
      !document ||
      !hasRequestedPermission ||
      (document.status !== "PUBLISHED" && !canManage)
    ) {
      await this.audit
        .record(req, "authorization.denied", `document:${id}`, "denied")
        .catch(() => undefined);
      throw new NotFoundException();
    }
    const version = document.versions[0];
    if (version?.storedFile.scans[0]?.status !== "CLEAN")
      throw new NotFoundException("Translation has no clean version");
    let storedFile = document.sensitive
      ? version?.distributedStoredFile
      : version?.storedFile;
    if (document.sensitive && version && !storedFile) {
      await this.watermark.prepareForPublication(id);
      const refreshed = await this.prisma.documentVersion.findUnique({
        where: { id: version.id },
        select: { distributedStoredFile: true },
      });
      storedFile = refreshed?.distributedStoredFile || null;
    }
    if (!storedFile)
      throw new NotFoundException("Translation has no downloadable version");
    await this.prisma.userDocumentActivity.upsert({
      where: {
        identity_documentId_action: {
          identity: req.identity.username,
          documentId: id,
          action: permission,
        },
      },
      update: { occurredAt: new Date() },
      create: {
        identity: req.identity.username,
        documentId: id,
        action: permission,
      },
    });
    const safeName =
      basename(storedFile.originalName.replaceAll("\\", "/")).replace(
        // eslint-disable-next-line no-control-regex -- control characters are what we strip
        /[\x00-\x1f\x7f]/gu,
        "_",
      ) || "document";
    const fallbackName = safeName.replace(/[^\x20-\x7e]|["%]/gu, "_");
    const utf8Name = encodeURIComponent(safeName).replace(
      /['()*]/gu,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    const disposition = `${inline ? "inline" : "attachment"}; filename="${fallbackName}"; filename*=UTF-8''${utf8Name}`;
    const setFileHeaders = (length: string) => {
      response.setHeader("Content-Type", storedFile.mimeType);
      response.setHeader("Content-Length", length);
      response.setHeader("Content-Disposition", disposition);
      response.setHeader("Cache-Control", "private, no-store");
      response.setHeader("X-Content-Type-Options", "nosniff");
    };
    if (inline && isMipObjectKey(storedFile.objectKey)) {
      if (storedFile.size > BigInt(50 * 1024 * 1024))
        throw new BadRequestException("Protected file is too large");
      return withMipCapacity(async () => {
        let plain: Buffer | undefined;
        try {
          plain = await readMipOffice(
            req,
            await readMipEnvelope(
              await this.storage.getObject(storedFile.objectKey),
            ),
            extname(safeName).toLowerCase(),
          );
          if ((await this.antivirus.scan(plain)).status !== "CLEAN")
            throw new ServiceUnavailableException(
              "Protected preview did not pass antivirus validation",
            );
          await this.audit.record(
            req,
            "document.mip.preview",
            `document:${id}`,
            "success",
            { locale },
            { notify: false },
          );
          setFileHeaders(String(plain.length));
          response.setHeader("Pragma", "no-cache");
          const content = plain;
          await new Promise<void>((resolve) => {
            const finish = () => {
              content.fill(0);
              resolve();
            };
            const timer = setTimeout(() => {
              response.destroy();
              finish();
            }, 30000);
            response.once("close", () => {
              clearTimeout(timer);
              finish();
            });
            response.end(content, () => {
              clearTimeout(timer);
              finish();
            });
          });
          return;
        } catch (error) {
          plain?.fill(0);
          await this.audit
            .record(
              req,
              "document.mip.preview",
              `document:${id}`,
              "denied",
              { locale },
              { notify: false },
            )
            .catch(() => undefined);
          throw error;
        }
      });
    }
    if (!inline) {
      await this.prisma.document.update({
        where: { id },
        data: { downloadCount: { increment: 1 } },
      });
      if (document.sensitive)
        await this.audit.record(
          req,
          "document.download",
          `document:${id}`,
          "success",
          { locale },
        );
    }
    const stream = await this.storage.getObject(storedFile.objectKey);
    stream.on("error", () => {
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.removeHeader("Content-Disposition");
      response.removeHeader("Content-Length");
      response.removeHeader("Content-Type");
      response.status(502).json({ message: "Stored file is unavailable" });
    });
    setFileHeaders(storedFile.size.toString());
    stream.pipe(response);
  }

  @Delete(":id")
  async removeByModerator(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, spaceId: true, categoryId: true },
    });
    if (
      !document ||
      !(await this.authorization.can(
        req.identity.groups,
        document.spaceId,
        "archive",
        document.categoryId ?? null,
      ))
    )
      throw new NotFoundException();
    const reviewIds = await this.prisma.documentReview.findMany({
      where: { documentId: id },
      select: { id: true, evidenceObjectKey: true },
    });
    await this.prisma.$transaction([
      this.prisma.userNotification.deleteMany({
        where: {
          resourceType: "document-review",
          resourceId: { in: reviewIds.map((review) => review.id) },
        },
      }),
      this.prisma.documentReview.deleteMany({ where: { documentId: id } }),
      this.prisma.document.update({
        where: { id },
        data: { deletedAt: new Date(), status: "ARCHIVED" },
      }),
    ]);
    await Promise.allSettled(
      reviewIds.flatMap((review) =>
        review.evidenceObjectKey
          ? [this.storage.removeObject(review.evidenceObjectKey)]
          : [],
      ),
    );
    await this.audit.record(
      req,
      "document.delete",
      `document:${id}`,
      "success",
    );
    return { deleted: true };
  }

  private async canManageDocument(
    req: IsmsRequest,
    spaceId: string,
    categoryId: string | null,
  ) {
    const permissions = await Promise.all(
      (["edit", "publish", "archive"] as const).map((permission) =>
        this.authorization.can(
          req.identity.groups,
          spaceId,
          permission,
          categoryId,
        ),
      ),
    );
    return permissions.some(Boolean);
  }
}

@ApiTags("incident-reports")
@Controller("incident-reports")
export class IncidentReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  publishedReports(@Req() req: IsmsRequest) {
    const groups = req.identity.groups;
    return this.prisma.annualIncidentReport.findMany({
      where: {
        status: "PUBLISHED",
        ...(isAdminIdentity(groups)
          ? {}
          : {
              OR: [
                { audience: { none: {} } },
                ...(groups.length
                  ? [
                      {
                        audience: {
                          some: {
                            group: {
                              active: true,
                              OR: groups.map((name) => ({
                                name: {
                                  equals: name,
                                  mode: "insensitive" as const,
                                },
                              })),
                            },
                          },
                        },
                      },
                    ]
                  : []),
              ],
            }),
      },
      select: {
        id: true,
        year: true,
        totalIncidents: true,
        criticalIncidents: true,
        resolvedIncidents: true,
        summary: true,
        lessonsLearned: true,
        updatedAt: true,
      },
      orderBy: { year: "desc" },
    });
  }
}

@ApiTags("administration")
@AdminOnly()
@Controller("admin")
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authorization: AuthorizationService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    private readonly directory: DirectoryService,
    private readonly sensitiveApprovals: SensitiveApprovalService,
  ) {}

  private async validateAccessRuleTargets(body: AccessRuleDto) {
    const [group, space] = await Promise.all([
      this.prisma.directoryGroup.findFirst({
        where: { id: body.groupId, active: true },
        select: { id: true },
      }),
      this.prisma.documentSpace.findFirst({
        where: { id: body.spaceId, deletedAt: null },
        select: { id: true },
      }),
    ]);
    if (!group)
      throw new BadRequestException("Access rules require an active AD group");
    if (!space)
      throw new BadRequestException("Access rules require an active space");
    if (
      body.categoryId &&
      !(await this.prisma.documentCategory.findFirst({
        where: { id: body.categoryId, spaceId: body.spaceId, deletedAt: null },
        select: { id: true },
      }))
    )
      throw new BadRequestException(
        "Access rules require a category in the selected space",
      );
    const validFrom = body.validFrom ? new Date(body.validFrom) : null;
    const validUntil = body.validUntil ? new Date(body.validUntil) : null;
    if (body.lifetime && validUntil)
      throw new BadRequestException("Lifetime access cannot have an expiry");
    if (validFrom && validUntil && validUntil <= validFrom)
      throw new BadRequestException("Access rule expiry must follow its start");
  }

  private validateIncidentReportCounts(body: AnnualIncidentReportDto) {
    if (
      body.criticalIncidents > body.totalIncidents ||
      body.resolvedIncidents > body.totalIncidents
    )
      throw new BadRequestException(
        "Critical and resolved incidents cannot exceed the total",
      );
  }

  private async validateIncidentReportAudience(groupIds: string[]) {
    if (!groupIds.length) return;
    const count = await this.prisma.directoryGroup.count({
      where: { id: { in: groupIds }, active: true },
    });
    if (count !== groupIds.length)
      throw new BadRequestException(
        "Incident report audiences require active AD groups",
      );
  }

  @Get("incident-reports")
  incidentReports() {
    return this.prisma.annualIncidentReport.findMany({
      include: {
        audience: {
          select: { group: { select: { id: true, name: true } } },
          orderBy: { group: { name: "asc" } },
        },
      },
      orderBy: { year: "desc" },
    });
  }

  @Post("incident-reports")
  async createIncidentReport(
    @Req() req: IsmsRequest,
    @Body() body: AnnualIncidentReportDto,
  ) {
    this.validateIncidentReportCounts(body);
    const { audienceGroupIds = [], ...reportData } = body;
    await this.validateIncidentReportAudience(audienceGroupIds);
    try {
      const report = await this.prisma.annualIncidentReport.create({
        data: {
          ...reportData,
          lessonsLearned: body.lessonsLearned || null,
          audience: {
            create: audienceGroupIds.map((groupId) => ({ groupId })),
          },
        },
      });
      await this.audit.record(
        req,
        "incident-report.create",
        `incident-report:${report.id}`,
        "success",
        {
          year: report.year,
          status: report.status,
          audienceGroups: audienceGroupIds.length,
        },
      );
      return report;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException("A report already exists for this year");
      throw error;
    }
  }

  @Put("incident-reports/:id")
  async updateIncidentReport(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: AnnualIncidentReportDto,
  ) {
    this.validateIncidentReportCounts(body);
    const { audienceGroupIds, ...reportData } = body;
    await this.validateIncidentReportAudience(audienceGroupIds ?? []);
    try {
      const report = await this.prisma.annualIncidentReport.update({
        where: { id },
        data: {
          ...reportData,
          lessonsLearned: body.lessonsLearned || null,
          ...(audienceGroupIds
            ? {
                audience: {
                  deleteMany: {},
                  create: audienceGroupIds.map((groupId) => ({ groupId })),
                },
              }
            : {}),
        },
      });
      await this.audit.record(
        req,
        "incident-report.update",
        `incident-report:${id}`,
        "success",
        {
          year: report.year,
          status: report.status,
          ...(audienceGroupIds
            ? { audienceGroups: audienceGroupIds.length }
            : {}),
        },
      );
      return report;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException("A report already exists for this year");
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      )
        throw new NotFoundException();
      throw error;
    }
  }

  @Delete("incident-reports/:id")
  async deleteIncidentReport(@Req() req: IsmsRequest, @Param("id") id: string) {
    try {
      const report = await this.prisma.annualIncidentReport.delete({
        where: { id },
      });
      await this.audit.record(
        req,
        "incident-report.delete",
        `incident-report:${id}`,
        "success",
        { year: report.year },
      );
      return { deleted: true };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2025"
      )
        throw new NotFoundException();
      throw error;
    }
  }

  @Get("check")
  async check(@Req() req: IsmsRequest) {
    const [preference, account, mappedSpaceCount] = await Promise.all([
      this.prisma.userPreference.findUnique({
        where: { identity: req.identity.username },
      }),
      this.prisma.adminAccount.findUnique({
        where: { username: req.identity.username },
        select: { primary: true },
      }),
      this.prisma.documentSpace.count({ where: { deletedAt: null } }),
    ]);
    return {
      authorized: true,
      isAdmin: true,
      username: req.identity.username,
      displayName: preference?.adminDisplayName || req.identity.displayName,
      profilePhoto:
        preference?.adminProfilePhoto || req.identity.profilePhoto || null,
      primaryAdmin: account?.primary || false,
      locale: preference?.locale || null,
      authentication: {
        source: req.identity.source,
        ssoConnected: req.identity.source === "trusted-proxy",
        sessionExpiresAt: req.identity.sessionExpiresAt || null,
        loginUrl: safeSsoPath(process.env.SSO_LOGIN_URL),
        logoutUrl:
          req.identity.source === "trusted-proxy"
            ? safeSsoPath(process.env.SSO_LOGOUT_URL)
            : null,
        diagnostics: {
          groupCount: req.identity.groups.length,
          mappedSpaceCount,
          administrator: true,
          administratorAccount: isAdminIdentity(req.identity.groups),
        },
      },
    };
  }

  @Get("dashboard")
  async dashboard() {
    const warningDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const [
      groups,
      rules,
      spaces,
      documents,
      syncErrors,
      quarantined,
      drafts,
      expiringCertificates,
      failingConnections,
    ] = await Promise.all([
      this.prisma.directoryGroup.count({ where: { active: true } }),
      this.prisma.accessRule.count(),
      this.prisma.documentSpace.count({ where: { deletedAt: null } }),
      this.prisma.document.count({ where: { deletedAt: null } }),
      this.prisma.directorySyncJob.count({ where: { status: "ERROR" } }),
      this.prisma.document.count({
        where: { deletedAt: null, status: "QUARANTINED" },
      }),
      this.prisma.document.count({
        where: { deletedAt: null, status: "DRAFT" },
      }),
      this.prisma.trustedCaCertificate.count({
        where: { validTo: { lte: warningDate } },
      }),
      this.prisma.directoryConnection.count({
        where: { enabled: true, lastTestStatus: "ERROR" },
      }),
    ]);
    return {
      groups,
      rules,
      spaces,
      documents,
      syncErrors,
      attention: {
        total:
          syncErrors +
          quarantined +
          drafts +
          expiringCertificates +
          failingConnections,
        syncErrors,
        failingConnections,
        expiringCertificates,
        quarantined,
        drafts,
      },
    };
  }

  @Get("groups")
  async groups(
    @Query("q") query = "",
    @Query("page") pageValue?: string,
    @Query("limit") limitValue = "50",
    @Query("sort") sort = "name",
    @Query("order") order: "asc" | "desc" = "asc",
  ) {
    if (typeof query !== "string")
      throw new BadRequestException("q must be a string");
    if (order !== "asc" && order !== "desc")
      throw new BadRequestException("order must be asc or desc");
    const q = query.trim().slice(0, 120);
    const where: Prisma.DirectoryGroupWhereInput = q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { distinguishedName: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};
    const page =
      Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
        ? Math.min(1000000, Number(pageValue))
        : 1;
    const limit =
      Number.isSafeInteger(Number(limitValue)) && Number(limitValue) > 0
        ? Math.min(200, Number(limitValue))
        : 50;
    const orderBy =
      sort === "memberCount"
        ? { memberCount: order }
        : sort === "lastSyncedAt"
          ? { lastSyncedAt: order }
          : { name: order };
    const queryOptions: Prisma.DirectoryGroupFindManyArgs = {
      where,
      include: {
        accessRules: {
          select: {
            id: true,
            space: {
              select: { id: true, slug: true, nameFr: true, nameEn: true },
            },
          },
        },
      },
      orderBy: [orderBy, { id: "asc" }],
      ...(pageValue ? { skip: (page - 1) * limit, take: limit } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.directoryGroup.findMany(queryOptions),
      pageValue ? this.prisma.directoryGroup.count({ where }) : 0,
    ]);
    return pageValue ? { items, page, limit, total } : items;
  }

  @Post("groups")
  async createGroup(@Req() req: IsmsRequest, @Body() body: DirectoryGroupDto) {
    try {
      const group = await this.prisma.directoryGroup.create({
        data: {
          name: body.name.trim(),
          distinguishedName: body.distinguishedName.trim(),
          description: body.description?.trim() || null,
          active: true,
        },
      });
      await this.audit.record(
        req,
        "directory-group.create",
        `directory-group:${group.id}`,
        "success",
        {
          name: group.name,
          distinguishedName: group.distinguishedName,
          source: "manual",
        },
      );
      return group;
    } catch {
      throw new ConflictException(
        "A group with this name or distinguished name already exists",
      );
    }
  }

  @Post("groups/import")
  async importGroup(
    @Req() req: IsmsRequest,
    @Body() body: ImportDirectoryGroupDto,
  ) {
    const group = await this.directory.importGroup(
      body.connectionId,
      body.distinguishedName,
    );
    await this.audit.record(
      req,
      "directory-group.import",
      `directory-group:${group.id}`,
      "success",
      {
        name: group.name,
        distinguishedName: group.distinguishedName,
        source: "directory",
      },
    );
    return group;
  }

  @Delete("groups/:id")
  async deleteGroup(@Req() req: IsmsRequest, @Param("id") id: string) {
    const group = await this.prisma.directoryGroup.findUnique({
      where: { id },
      include: { _count: { select: { accessRules: true } } },
    });
    if (!group) throw new NotFoundException();
    await this.prisma.$transaction([
      this.prisma.accessRule.deleteMany({ where: { groupId: id } }),
      this.prisma.directoryGroup.delete({ where: { id } }),
    ]);
    await this.audit.record(
      req,
      "directory-group.delete",
      `directory-group:${id}`,
      "success",
      {
        name: group.name,
        synchronized: Boolean(group.lastSyncedAt),
        deletedAccessRules: group._count.accessRules,
      },
    );
    return {
      deleted: true,
      synchronized: Boolean(group.lastSyncedAt),
      deletedAccessRules: group._count.accessRules,
    };
  }

  @Get("access-rules")
  async rules(
    @Query("q") query = "",
    @Query("page") pageValue?: string,
    @Query("limit") limitValue = "50",
    @Query("order") order: "asc" | "desc" = "asc",
  ) {
    if (typeof query !== "string")
      throw new BadRequestException("q must be a string");
    if (order !== "asc" && order !== "desc")
      throw new BadRequestException("order must be asc or desc");
    const q = query.trim().slice(0, 120);
    const where: Prisma.AccessRuleWhereInput = q
      ? {
          OR: [
            { group: { name: { contains: q, mode: "insensitive" as const } } },
            {
              space: { nameFr: { contains: q, mode: "insensitive" as const } },
            },
            {
              space: { nameEn: { contains: q, mode: "insensitive" as const } },
            },
          ],
        }
      : {};
    const page =
      Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
        ? Math.min(1000000, Number(pageValue))
        : 1;
    const limit =
      Number.isSafeInteger(Number(limitValue)) && Number(limitValue) > 0
        ? Math.min(200, Number(limitValue))
        : 50;
    const options: Prisma.AccessRuleFindManyArgs = {
      where,
      include: { group: true, space: true, category: true },
      orderBy: [
        { group: { name: order } },
        { space: { slug: order } },
        { id: "asc" },
      ],
      ...(pageValue ? { skip: (page - 1) * limit, take: limit } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.accessRule.findMany(options),
      pageValue ? this.prisma.accessRule.count({ where }) : 0,
    ]);
    return pageValue ? { items, page, limit, total } : items;
  }

  @Post("access-rules")
  async createRule(@Req() req: IsmsRequest, @Body() body: AccessRuleDto) {
    await this.validateAccessRuleTargets(body);
    try {
      const rule = await this.prisma.accessRule.create({
        data: accessRuleData(body),
        include: { group: true, space: true, category: true },
      });
      await this.audit.record(
        req,
        "access-rule.create",
        `access-rule:${rule.id}`,
        "success",
        { groupId: body.groupId, spaceId: body.spaceId },
      );
      return rule;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException(
          "A rule already exists for this group and space",
        );
      throw error;
    }
  }

  @Put("access-rules/:id")
  async updateRule(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: AccessRuleDto,
  ) {
    const existing = await this.prisma.accessRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException();
    await this.validateAccessRuleTargets(body);
    let rule;
    try {
      rule = await this.prisma.accessRule.update({
        where: { id },
        data: accessRuleData(body),
        include: { group: true, space: true, category: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      )
        throw new ConflictException(
          "A rule already exists for this group and space",
        );
      throw error;
    }
    await this.audit.record(
      req,
      "access-rule.update",
      `access-rule:${id}`,
      "success",
      { before: existing, after: body },
    );
    return rule;
  }

  @Delete("access-rules/:id")
  async deleteRule(@Req() req: IsmsRequest, @Param("id") id: string) {
    const existing = await this.prisma.accessRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException();
    await this.prisma.accessRule.delete({ where: { id } });
    await this.audit.record(
      req,
      "access-rule.delete",
      `access-rule:${id}`,
      "success",
      { groupId: existing.groupId, spaceId: existing.spaceId },
    );
    return { deleted: true };
  }

  @Post("access-rules/simulate")
  async simulateAccess(@Body() body: AccessSimulationDto) {
    const session = body.identity
      ? await this.prisma.directoryUserSession.findFirst({
          where: { username: { equals: body.identity, mode: "insensitive" } },
          orderBy: { lastUsedAt: "desc" },
          select: { username: true, displayName: true, groups: true },
        })
      : null;
    const groups = [
      ...new Set([
        ...body.groups.map((group) => group.trim()).filter(Boolean),
        ...((session?.groups as string[] | undefined) || []),
      ]),
    ].slice(0, 512);
    const permissions = await this.authorization.permittedSpacesFor(
      groups,
      accessPermissionKeys,
    );
    const spaces = await this.prisma.documentSpace.findMany({
      where: { deletedAt: null },
      select: { id: true, slug: true, nameFr: true, nameEn: true },
      orderBy: { slug: "asc" },
    });
    return {
      identity: session
        ? { username: session.username, displayName: session.displayName }
        : null,
      groups,
      spaces: spaces.map((space) => ({
        ...space,
        permissions: Object.fromEntries(
          accessPermissionKeys.map((permission) => [
            permission,
            permissions
              .get(permission)!
              .some((permitted) => permitted.id === space.id),
          ]),
        ),
      })),
    };
  }

  @Get("access-rules/anomalies")
  async accessAnomalies() {
    const now = new Date();
    const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const rules = await this.prisma.accessRule.findMany({
      include: { group: true, space: true, category: true },
      orderBy: { updatedAt: "desc" },
    });
    return rules.flatMap((rule) => {
      const permissions = accessPermissionKeys.filter((key) => rule[key]);
      const anomalies: Array<{
        type: string;
        severity: string;
        message: string;
      }> = [];
      if (!rule.group.active)
        anomalies.push({
          type: "INACTIVE_GROUP",
          severity: "high",
          message: "Rule targets an inactive group",
        });
      if (rule.validUntil && rule.validUntil <= now)
        anomalies.push({
          type: "EXPIRED",
          severity: "high",
          message: "Rule has expired",
        });
      else if (rule.validUntil && rule.validUntil <= soon)
        anomalies.push({
          type: "EXPIRING",
          severity: "medium",
          message: "Rule expires within 30 days",
        });
      if (permissions.length === 0)
        anomalies.push({
          type: "EMPTY",
          severity: "medium",
          message: "Rule grants no permission",
        });
      if (permissions.length === accessPermissionKeys.length)
        anomalies.push({
          type: "BROAD",
          severity: "low",
          message: "Rule grants every document permission",
        });
      if (!rule.justification)
        anomalies.push({
          type: "NO_JUSTIFICATION",
          severity: "low",
          message: "Rule has no justification",
        });
      return anomalies.map((anomaly) => ({
        ...anomaly,
        ruleId: rule.id,
        group: rule.group.name,
        space: rule.space.slug,
      }));
    });
  }

  @Post("access-rules/bulk")
  async bulkAccessRules(
    @Req() req: IsmsRequest,
    @Body() body: AccessRuleBulkDto,
  ) {
    for (const rule of body.rules) await this.validateAccessRuleTargets(rule);
    const saved = await this.prisma.$transaction(async (tx) => {
      const records = [];
      for (const rule of body.rules) {
        const where = {
          groupId: rule.groupId,
          spaceId: rule.spaceId,
          categoryId: rule.categoryId || null,
        };
        const existing = await tx.accessRule.findFirst({
          where,
          select: { id: true },
        });
        const options = {
          data: accessRuleData(rule),
          include: { group: true, space: true, category: true },
        };
        records.push(
          existing
            ? await tx.accessRule.update({
                where: { id: existing.id },
                ...options,
              })
            : await tx.accessRule.create(options),
        );
      }
      return records;
    });
    await this.audit.record(
      req,
      "access-rule.bulk",
      "access-rules",
      "success",
      {
        count: saved.length,
      },
    );
    return saved;
  }

  @Post("access-rules/diff")
  async accessRuleDiff(@Body() body: AccessRuleBulkDto) {
    const existing = await this.prisma.accessRule.findMany();
    const byKey = new Map(
      existing.map((rule) => [`${rule.groupId}:${rule.spaceId}`, rule]),
    );
    return body.rules
      .map((rule) => {
        const current = byKey.get(`${rule.groupId}:${rule.spaceId}`);
        const changes = accessPermissionKeys
          .filter((key) => Boolean(current?.[key]) !== rule[key])
          .map((key) => ({
            permission: key,
            before: Boolean(current?.[key]),
            after: rule[key],
          }));
        return {
          groupId: rule.groupId,
          spaceId: rule.spaceId,
          newRule: !current,
          changes,
        };
      })
      .filter((entry) => entry.newRule || entry.changes.length > 0);
  }

  @Put("spaces/:id/owner")
  async setSpaceOwner(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: SpaceOwnerDto,
  ) {
    if (body.groupId) {
      const group = await this.prisma.directoryGroup.findFirst({
        where: { id: body.groupId, active: true },
        select: { id: true },
      });
      if (!group)
        throw new BadRequestException("Space owner must be an active group");
    }
    const space = await this.prisma.documentSpace.update({
      where: { id },
      data: { ownerGroupId: body.groupId || null },
      include: { ownerGroup: true },
    });
    await this.audit.record(
      req,
      "space.owner.update",
      `space:${id}`,
      "success",
      {
        ownerGroupId: body.groupId || null,
      },
    );
    return space;
  }

  private async accessState() {
    const [rules, spaces] = await Promise.all([
      this.prisma.accessRule.findMany({
        include: {
          group: { select: { name: true } },
          space: { select: { slug: true } },
        },
        orderBy: [{ groupId: "asc" }, { spaceId: "asc" }],
      }),
      this.prisma.documentSpace.findMany({
        where: { deletedAt: null },
        select: { id: true, slug: true, ownerGroupId: true },
        orderBy: { id: "asc" },
      }),
    ]);
    return { rules, spaces };
  }

  @Get("access-snapshots")
  accessSnapshots() {
    return this.prisma.accessSnapshot.findMany({
      select: {
        id: true,
        label: true,
        sha256: true,
        signature: true,
        identity: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
  }

  @Post("access-snapshots")
  async createAccessSnapshot(
    @Req() req: IsmsRequest,
    @Body() body: AccessSnapshotDto,
  ) {
    const state = await this.accessState();
    const serialized = JSON.stringify(state);
    const sha256 = createHash("sha256").update(serialized).digest("hex");
    const signatureKey = process.env.ENCRYPTION_KEY;
    if (!signatureKey)
      throw new ServiceUnavailableException(
        "ENCRYPTION_KEY is required to sign access snapshots",
      );
    const signature = createHmac("sha256", signatureKey)
      .update(sha256)
      .digest("hex");
    const snapshot = await this.prisma.accessSnapshot.create({
      data: {
        label: body.label.trim(),
        state,
        sha256,
        signature,
        identity: req.identity.username,
      },
    });
    await this.audit.record(
      req,
      "access-snapshot.create",
      `access-snapshot:${snapshot.id}`,
      "success",
      { sha256 },
    );
    return snapshot;
  }

  @Get("access-snapshots/compare")
  async compareAccessSnapshots(
    @Query("from") from: string,
    @Query("to") to: string,
  ) {
    const snapshots = await this.prisma.accessSnapshot.findMany({
      where: { id: { in: [from, to] } },
    });
    const left = snapshots.find((snapshot) => snapshot.id === from);
    const right = snapshots.find((snapshot) => snapshot.id === to);
    if (!left || !right) throw new NotFoundException();
    type SnapshotRule = Record<string, unknown> & {
      groupId: string;
      spaceId: string;
    };
    type SnapshotSpace = {
      id: string;
      ownerGroupId: string | null;
    };
    type SnapshotState = { rules: SnapshotRule[]; spaces: SnapshotSpace[] };
    const normalize = (value: Prisma.JsonValue) => value as SnapshotState;
    const leftState = normalize(left.state);
    const rightState = normalize(right.state);
    const leftRules = new Map(
      leftState.rules.map((rule) => [`${rule.groupId}:${rule.spaceId}`, rule]),
    );
    const rightRules = new Map(
      rightState.rules.map((rule) => [`${rule.groupId}:${rule.spaceId}`, rule]),
    );
    const ruleKeys = new Set([...leftRules.keys(), ...rightRules.keys()]);
    const rules: Array<{
      key: string;
      change: "added" | "removed" | "updated";
      permissions?: Permission[];
      validityChanged?: boolean;
    }> = [];
    for (const key of ruleKeys) {
      const before = leftRules.get(key);
      const after = rightRules.get(key);
      if (!before) {
        rules.push({ key, change: "added" });
        continue;
      }
      if (!after) {
        rules.push({ key, change: "removed" });
        continue;
      }
      const permissions = accessPermissionKeys.filter(
        (permission) =>
          Boolean(before[permission]) !== Boolean(after[permission]),
      );
      const validityChanged =
        before.validFrom !== after.validFrom ||
        before.validUntil !== after.validUntil;
      if (permissions.length > 0 || validityChanged)
        rules.push({ key, change: "updated", permissions, validityChanged });
    }
    const leftSpaces = new Map(
      leftState.spaces.map((space) => [space.id, space]),
    );
    const owners = rightState.spaces.flatMap((space) => {
      const before = leftSpaces.get(space.id)?.ownerGroupId || null;
      const after = space.ownerGroupId || null;
      return before === after ? [] : [{ spaceId: space.id, before, after }];
    });
    return {
      from: { id: left.id, label: left.label, sha256: left.sha256 },
      to: { id: right.id, label: right.label, sha256: right.sha256 },
      changed: left.sha256 !== right.sha256,
      rules,
      owners,
      summary: {
        ruleChanges: rules.length,
        ownerChanges: owners.length,
      },
    };
  }

  @Get("access-snapshots/:id/export")
  async exportAccessSnapshot(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Res() response: Response,
  ) {
    const snapshot = await this.prisma.accessSnapshot.findUnique({
      where: { id },
    });
    if (!snapshot) throw new NotFoundException();
    const approvalId = await this.sensitiveApprovals.require(
      req,
      "SENSITIVE_EXPORT",
      "ACCESS_SNAPSHOT",
      id,
      `Export signed access snapshot ${snapshot.label}`,
    );
    await this.sensitiveApprovals.execute(approvalId);
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="access-snapshot-${snapshot.id}.json"`,
    );
    response.json({
      format: "isms-access-snapshot-v1",
      id: snapshot.id,
      label: snapshot.label,
      createdAt: snapshot.createdAt,
      identity: snapshot.identity,
      sha256: snapshot.sha256,
      signature: snapshot.signature,
      state: snapshot.state,
    });
  }

  @Get("access-attention")
  async accessAttention() {
    const [anomalies, ownersMissing, snapshots] = await Promise.all([
      this.accessAnomalies(),
      this.prisma.documentSpace.count({
        where: { deletedAt: null, ownerGroupId: null },
      }),
      this.prisma.accessSnapshot.count(),
    ]);
    return {
      total: anomalies.length + ownersMissing + Number(snapshots === 0),
      high: anomalies.filter((item) => item.severity === "high").length,
      anomalies: anomalies.length,
      spacesWithoutOwner: ownersMissing,
      snapshotMissing: snapshots === 0,
    };
  }

  @Get("spaces")
  spaces() {
    return this.prisma.documentSpace.findMany({
      where: { deletedAt: null },
      include: {
        categories: { where: { deletedAt: null } },
        ownerGroup: { select: { id: true, name: true, active: true } },
        _count: { select: { documents: true, accessRules: true } },
      },
      orderBy: { slug: "asc" },
    });
  }

  @Post("spaces")
  async createSpace(@Req() req: IsmsRequest, @Body() body: SpaceDto) {
    const slug = body.slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug))
      throw new BadRequestException("Invalid slug");
    const space = await this.prisma.documentSpace.create({
      data: { ...body, slug },
    });
    await this.audit.record(
      req,
      "space.create",
      `space:${space.id}`,
      "success",
      { slug },
    );
    return space;
  }

  @Put("spaces/:id")
  async updateSpace(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: SpaceDto,
  ) {
    const slug = body.slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug))
      throw new BadRequestException("Invalid slug");
    const space = await this.prisma.documentSpace.update({
      where: { id },
      data: { ...body, slug },
    });
    await this.audit.record(req, "space.update", `space:${id}`, "success", {
      slug,
    });
    return space;
  }

  @Delete("spaces/:id")
  async deleteSpace(@Req() req: IsmsRequest, @Param("id") id: string) {
    const existing = await this.prisma.documentSpace.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException();
    await this.prisma.documentSpace.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    await this.audit.record(req, "space.archive", `space:${id}`, "success");
    return { deleted: true };
  }

  @Delete("spaces/:id/permanent")
  async permanentlyDeleteSpace(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
  ) {
    const existing = await this.prisma.documentSpace.findUnique({
      where: { id },
      include: {
        _count: {
          select: { documents: true, categories: true, accessRules: true },
        },
      },
    });
    if (!existing) throw new NotFoundException();
    const dependencies = existing._count;
    if (
      dependencies.documents > 0 ||
      dependencies.categories > 0 ||
      dependencies.accessRules > 0
    ) {
      throw new ConflictException({
        message:
          "Document space must be empty before it can be permanently deleted",
        dependencies,
      });
    }
    await this.prisma.$transaction([
      this.prisma.documentSpace.delete({ where: { id } }),
      this.prisma.sensitiveOperationApproval.deleteMany({
        where: {
          operation: "PERMANENT_DELETE",
          targetType: "DOCUMENT_SPACE",
          targetId: id,
        },
      }),
    ]);
    await this.audit.record(req, "space.delete", `space:${id}`, "success", {
      slug: existing.slug,
    });
    return { deleted: true };
  }

  @Post("categories")
  async createCategory(@Req() req: IsmsRequest, @Body() body: CategoryDto) {
    const slug = body.slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug))
      throw new BadRequestException("Invalid slug");
    const space = await this.prisma.documentSpace.findFirst({
      where: { id: body.spaceId, deletedAt: null },
      select: { id: true },
    });
    if (!space) throw new BadRequestException("Invalid active document space");
    const parentId = body.parentId || null;
    if (parentId) {
      const parent = await this.prisma.documentCategory.findFirst({
        where: { id: parentId, spaceId: body.spaceId, deletedAt: null },
        select: { id: true },
      });
      if (!parent)
        throw new BadRequestException(
          "Parent category must be in the same space",
        );
    }
    const category = await this.prisma.documentCategory.create({
      data: { ...body, parentId, slug },
    });
    await this.audit.record(
      req,
      "category.create",
      `category:${category.id}`,
      "success",
      { spaceId: body.spaceId, slug },
    );
    return category;
  }

  @Put("categories/:id")
  async updateCategory(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: CategoryDto,
  ) {
    const existing = await this.prisma.documentCategory.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException();
    const slug = body.slug.trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(slug))
      throw new BadRequestException("Invalid slug");
    const space = await this.prisma.documentSpace.findFirst({
      where: { id: body.spaceId, deletedAt: null },
      select: { id: true },
    });
    if (!space) throw new BadRequestException("Invalid active document space");
    const parentId = body.parentId || null;
    if (parentId === id)
      throw new BadRequestException("A category cannot be its own parent");
    if (parentId) {
      const categories = await this.prisma.documentCategory.findMany({
        where: { spaceId: body.spaceId, deletedAt: null },
        select: { id: true, parentId: true },
      });
      const byId = new Map(categories.map((item) => [item.id, item.parentId]));
      if (!byId.has(parentId))
        throw new BadRequestException(
          "Parent category must be in the same space",
        );
      let current: string | null | undefined = parentId;
      while (current) {
        if (current === id)
          throw new BadRequestException(
            "Category hierarchy cannot contain a cycle",
          );
        current = byId.get(current);
      }
    }
    if (existing.spaceId !== body.spaceId) {
      const [documentCount, childCount] = await Promise.all([
        this.prisma.document.count({
          where: { categoryId: id, deletedAt: null },
        }),
        this.prisma.documentCategory.count({
          where: { parentId: id, deletedAt: null },
        }),
      ]);
      if (documentCount > 0 || childCount > 0)
        throw new ConflictException(
          "A category with documents or subcategories cannot be moved between spaces",
        );
    }
    const category = await this.prisma.documentCategory.update({
      where: { id },
      data: { ...body, parentId, slug },
    });
    await this.audit.record(
      req,
      "category.update",
      `category:${id}`,
      "success",
      {
        before: {
          spaceId: existing.spaceId,
          parentId: existing.parentId,
          slug: existing.slug,
          nameFr: existing.nameFr,
          nameEn: existing.nameEn,
        },
        after: {
          spaceId: body.spaceId,
          parentId,
          slug,
          nameFr: body.nameFr,
          nameEn: body.nameEn,
        },
      },
    );
    return category;
  }

  @Delete("categories/:id")
  async deleteCategory(@Req() req: IsmsRequest, @Param("id") id: string) {
    const existing = await this.prisma.documentCategory.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException();
    const affectedDocuments = await this.prisma.document.count({
      where: { categoryId: id },
    });
    await this.prisma.$transaction([
      this.prisma.document.updateMany({
        where: { categoryId: id },
        data: { categoryId: null },
      }),
      this.prisma.documentCategory.updateMany({
        where: { parentId: id },
        data: { parentId: existing.parentId },
      }),
      this.prisma.documentCategory.update({
        where: { id },
        data: { deletedAt: new Date() },
      }),
    ]);
    await this.audit.record(
      req,
      "category.archive",
      `category:${id}`,
      "success",
      { affectedDocuments },
    );
    return { deleted: true, affectedDocuments };
  }

  @Get("audit")
  async auditEvents(
    @Query("page") pageValue = "1",
    @Query("limit") limitValue = "50",
    @Query("action") action?: unknown,
    @Query("result") result?: unknown,
  ) {
    if (action !== undefined && typeof action !== "string")
      throw new BadRequestException("action must be a string");
    if (result !== undefined && typeof result !== "string")
      throw new BadRequestException("result must be a string");
    if (action !== undefined && action.length > 200)
      throw new BadRequestException("action must not exceed 200 characters");
    if (result !== undefined && result.length > 64)
      throw new BadRequestException("result must not exceed 64 characters");
    const page =
      Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
        ? Math.min(1000000, Number(pageValue))
        : 1;
    const limit =
      Number.isSafeInteger(Number(limitValue)) && Number(limitValue) > 0
        ? Math.min(200, Number(limitValue))
        : 50;
    const where: Prisma.AuditEventWhereInput = {
      ...(action
        ? { action: { contains: action, mode: "insensitive" as const } }
        : {}),
      ...(result ? { result } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where,
        orderBy: [{ occurredAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditEvent.count({ where }),
    ]);
    return { items: items.map(serializeAuditEvent), page, limit, total };
  }

  @Get("audit/export")
  async exportAudit(
    @Req() req: IsmsRequest,
    @Res() response: Response,
    @Query("format") format = "json",
  ) {
    const normalizedFormat = format === "csv" ? "csv" : "json";
    const approvalId = await this.sensitiveApprovals.require(
      req,
      "SENSITIVE_EXPORT",
      "AUDIT_LOG",
      normalizedFormat,
      `Export audit log as ${normalizedFormat}`,
    );
    const items = await this.prisma.auditEvent.findMany({
      orderBy: [{ occurredAt: "desc" }, { id: "asc" }],
      take: 10000,
    });
    await this.sensitiveApprovals.execute(approvalId);
    if (normalizedFormat === "csv") {
      const escape = (value: unknown) => {
        const text = String(value ?? "");
        const unsafe =
          /^[\s\uFEFF]*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]/u.test(text) ||
          /^[\t\r\n]/.test(text);
        // Spreadsheet display safety; the JSON export retains the original values.
        return `"${(unsafe ? "\t" + text : text).replace(/"/g, '""')}"`;
      };
      const lines = [
        [
          "occurredAt",
          "identity",
          "ipAddress",
          "action",
          "resource",
          "result",
          "correlationId",
        ].join(","),
        ...items.map((item) =>
          [
            item.occurredAt.toISOString(),
            item.identity,
            item.ipAddress,
            item.action,
            item.resource,
            item.result,
            item.correlationId,
          ]
            .map(escape)
            .join(","),
        ),
      ];
      response
        .type("text/csv")
        .attachment("isms-audit.csv")
        .send(lines.join("\n"));
      return;
    }
    response
      .type("application/json")
      .attachment("isms-audit.json")
      .send(JSON.stringify(items.map(serializeAuditEvent), null, 2));
  }

  @Get("settings")
  async settings() {
    const settings = await this.prisma.applicationSetting.findMany({
      orderBy: { key: "asc" },
    });
    return settings.map((setting) => {
      const value = setting.value as { protected?: boolean };
      return value?.protected
        ? { ...setting, value: { protected: true } }
        : setting;
    });
  }

  @Put("settings/:key")
  async updateSetting(
    @Req() req: IsmsRequest,
    @Param("key") key: string,
    @Body() value: Record<string, unknown>,
  ) {
    if (!/^[a-z][a-z0-9.-]{1,79}$/.test(key))
      throw new BadRequestException("Invalid setting key");
    if (key === "portal.languages") value = validateLanguageSettings(value);
    const sensitive = /(password|secret|token|credential|bind)/i.test(key);
    const jsonValue = sensitive
      ? ({
          protected: true,
          encrypted: this.crypto.encrypt(JSON.stringify(value)),
        } as Prisma.InputJsonValue)
      : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);
    const setting = await this.prisma.applicationSetting.upsert({
      where: { key },
      update: { value: jsonValue },
      create: { key, value: jsonValue },
    });
    await this.audit.record(req, "setting.update", `setting:${key}`, "success");
    return setting;
  }
}

const allowedExtensions: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".docx": [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/zip",
  ],
  ".xlsx": [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/zip",
  ],
  ".pptx": [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
  ],
  ".png": ["image/png"],
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".txt": ["text/plain"],
  ".csv": ["text/csv", "text/plain", "application/vnd.ms-excel"],
};
// Permanent watermarking (sensitive documents) only supports these formats.
const watermarkableExtensions = [".pdf", ".docx", ".xlsx"];
const assertSensitiveFormat = (sensitive: boolean, extension: string) => {
  if (sensitive && !watermarkableExtensions.includes(extension))
    throw new BadRequestException(
      "Sensitive documents must be PDF, DOCX or XLSX (watermarking)",
    );
};
const isUtf8Text = (content: Buffer) => {
  if (content.subarray(0, 8192).includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(content);
    return true;
  } catch {
    return false;
  }
};
const magicMatches = (content: Buffer, extension: string) => {
  if (extension === ".pdf")
    return content.subarray(0, 5).toString() === "%PDF-";
  if ([".docx", ".xlsx", ".pptx"].includes(extension))
    return content[0] === 0x50 && content[1] === 0x4b;
  if (extension === ".png")
    return content
      .subarray(0, 8)
      .equals(Buffer.from("89504e470d0a1a0a", "hex"));
  if ([".jpg", ".jpeg"].includes(extension))
    return content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  if ([".txt", ".csv"].includes(extension)) return isUtf8Text(content);
  return false;
};

const watermarkPositions = ["HEADER", "CENTER", "FOOTER"] as const;
const parseWatermarkPosition = (value?: string) => {
  const position = value || "CENTER";
  if (
    !watermarkPositions.includes(
      position as (typeof watermarkPositions)[number],
    )
  )
    throw new BadRequestException("Invalid watermark position");
  return position as (typeof watermarkPositions)[number];
};

@ApiTags("document administration")
@AdminOnly()
@Controller("admin/documents")
export class DocumentAdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly antivirus: AntivirusService,
    private readonly audit: AuditService,
    private readonly watermark: WatermarkService,
  ) {}

  @Get()
  async list(
    @Query("q") query = "",
    @Query("page") pageValue?: string,
    @Query("limit") limitValue = "50",
    @Query("sort") sort = "updatedAt",
    @Query("order") order: "asc" | "desc" = "desc",
    @Query("summary") summary?: string,
    @Query() filters: DocumentFilters = {},
    @Query("status") status = "",
  ) {
    if (typeof query !== "string")
      throw new BadRequestException("q must be a string");
    if (order !== "asc" && order !== "desc")
      throw new BadRequestException("order must be asc or desc");
    if (
      typeof status !== "string" ||
      (status !== "" &&
        !Object.values(DocumentStatus).includes(status as DocumentStatus))
    )
      throw new BadRequestException("Invalid document status");
    const q = query.trim().slice(0, 200);
    const metadataFilters = await resolvedMetadataWhere(this.prisma, filters);
    const metadataMatches = q
      ? await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT id FROM "Document" WHERE "deletedAt" IS NULL
      AND EXISTS (SELECT 1 FROM jsonb_each_text(metadata) AS field WHERE field.key ILIKE ${`%${q}%`} OR field.value ILIKE ${`%${q}%`})
    `)
      : [];
    const where: Prisma.DocumentWhereInput = {
      deletedAt: null,
      ...(status ? { status: status as DocumentStatus } : {}),
      ...(metadataFilters.length ? { AND: metadataFilters } : {}),
      ...(q
        ? {
            OR: [
              {
                translations: {
                  some: {
                    OR: [
                      { title: { contains: q, mode: "insensitive" as const } },
                      {
                        description: {
                          contains: q,
                          mode: "insensitive" as const,
                        },
                      },
                    ],
                  },
                },
              },
              { slug: { contains: q, mode: "insensitive" as const } },
              { id: { in: metadataMatches.map((item) => item.id) } },
            ],
          }
        : {}),
    };
    if (summary === "true") {
      const summaryPage =
        Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
          ? Math.min(1000000, Number(pageValue))
          : 1;
      const summaryLimit = Math.min(
        200,
        Math.max(1, Math.floor(Number(limitValue) || 50)),
      );
      const items = await this.prisma.document.findMany({
        where,
        select: {
          id: true,
          translations: { select: { locale: true, title: true } },
          versions: {
            select: { id: true, locale: true, version: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        skip: (summaryPage - 1) * summaryLimit,
        take: summaryLimit,
      });
      return pageValue
        ? {
            items,
            page: summaryPage,
            limit: summaryLimit,
            total: await this.prisma.document.count({ where }),
          }
        : items;
    }
    const page =
      Number.isSafeInteger(Number(pageValue)) && Number(pageValue) > 0
        ? Math.min(1000000, Number(pageValue))
        : 1;
    const limit = Math.min(
      200,
      Math.max(1, Math.floor(Number(limitValue) || 50)),
    );
    const orderBy =
      sort === "status"
        ? { status: order }
        : sort === "publishedAt"
          ? { publishedAt: order }
          : { updatedAt: order };
    const options: Prisma.DocumentFindManyArgs = {
      where,
      include: {
        translations: true,
        versions: {
          select: { id: true, locale: true, version: true, createdAt: true },
          orderBy: { createdAt: "desc" },
        },
        category: true,
        space: true,
      },
      orderBy: [orderBy, { id: "asc" }],
      ...(pageValue ? { skip: (page - 1) * limit, take: limit } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.document.findMany(options),
      pageValue ? this.prisma.document.count({ where }) : Promise.resolve(0),
    ]);
    return pageValue ? { items, page, limit, total } : items;
  }

  @Get("trash")
  async trash() {
    return this.prisma.document.findMany({
      where: { deletedAt: { not: null }, destroyedAt: null },
      select: {
        id: true,
        slug: true,
        deletedAt: true,
        translations: { select: { title: true } },
      },
      orderBy: { deletedAt: "desc" },
      take: 100,
    });
  }

  @Post(":id/trash/restore")
  async restoreFromTrash(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.$transaction(async (tx) => {
      // Destroyed documents keep a tombstone but can never come back.
      const restored = await tx.document.updateMany({
        where: { id, deletedAt: { not: null }, destroyedAt: null },
        data: { deletedAt: null, status: "ARCHIVED" },
      });
      if (restored.count !== 1)
        throw new NotFoundException("Document not found in trash");
      return tx.document.findUnique({ where: { id } });
    });
    await this.audit.record(
      req,
      "document.trash.restore",
      `document:${id}`,
      "success",
    );
    return document;
  }

  @Post("external")
  async createExternal(
    @Req() req: IsmsRequest,
    @Body() body: ExternalDocumentDto,
  ) {
    return createExternalDocument(this.prisma, this.audit, req, body);
  }

  @Post()
  @ApiConsumes("multipart/form-data")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    }),
  )
  async upload(
    @Req() req: IsmsRequest,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() body: Record<string, string>,
  ) {
    if (!file) throw new BadRequestException("A file is required");
    if (!(supportedLanguages as readonly string[]).includes(body.locale))
      throw new BadRequestException("Unsupported document language");
    if (!body.spaceId || !body.title?.trim())
      throw new BadRequestException("spaceId and title are required");
    const sensitive = body.sensitive === "true";
    const suppressEmailNotifications =
      body.suppressEmailNotifications === "true";
    const watermarkPosition = parseWatermarkPosition(body.watermarkPosition);
    const existing = body.documentId
      ? await this.prisma.document.findFirst({
          where: { id: body.documentId, deletedAt: null },
          select: { id: true, spaceId: true, sensitive: true },
        })
      : null;
    if (body.documentId && !existing) throw new NotFoundException();
    if (existing && existing.spaceId !== body.spaceId)
      throw new BadRequestException(
        "A version must remain in its document space",
      );
    if (existing)
      await assertNotLockedByOther(
        this.prisma,
        existing.id,
        req.identity.username,
      );
    const extension = extname(file.originalname).toLowerCase();
    const protectedOffice = isProtectedOffice(file.buffer, extension);
    if (sensitive || existing?.sensitive)
      await assertCanMarkSensitive(this.prisma, req);
    assertSensitiveFormat(sensitive || !!existing?.sensitive, extension);
    if (
      !allowedExtensions[extension]?.includes(file.mimetype) ||
      (!magicMatches(file.buffer, extension) && !protectedOffice)
    ) {
      throw new BadRequestException(
        "File extension, MIME type and content are inconsistent",
      );
    }
    const [space, category] = await Promise.all([
      this.prisma.documentSpace.findFirst({
        where: { id: body.spaceId, deletedAt: null },
      }),
      body.categoryId
        ? this.prisma.documentCategory.findFirst({
            where: {
              id: body.categoryId,
              spaceId: body.spaceId,
              deletedAt: null,
            },
          })
        : Promise.resolve(null),
    ]);
    if (!space || (body.categoryId && !category))
      throw new BadRequestException("Invalid space or category");
    const receipt = uploadReceipt(req.identity.username, body, file);
    const previousUpload = await findUploadReceipt(this.prisma, receipt);
    if (previousUpload) return previousUpload.document;
    if (!existing)
      await rejectDuplicate(
        this.prisma,
        createHash("sha256").update(file.buffer).digest("hex"),
        {},
      );
    let replayed = false;
    const scan = protectedOffice
      ? await scanMipUpload(
          req,
          file.buffer,
          extension,
          sensitive || !!existing?.sensitive,
          this.antivirus,
        )
      : await this.antivirus.scan(file.buffer);
    const documentId = existing?.id || randomUUID();
    const objectKey = await this.storage.uploadKey(
      `${scan.status === "CLEAN" ? "documents" : "quarantine"}/${documentId}/${body.locale}/${protectedOffice ? "mip-" : ""}${randomUUID()}${extension}`,
      body.storageTargetId,
    );
    const comparison = await prepareVersionComparison(
      this.prisma,
      this.storage,
      documentId,
      body.locale,
      file.buffer,
      extension,
      scan.status === "CLEAN" && !protectedOffice,
    );
    await this.storage.putObject(objectKey, file.buffer, {
      "Content-Type": file.mimetype,
      "X-Amz-Meta-Sha256": createHash("sha256")
        .update(file.buffer)
        .digest("hex"),
    });
    const result = await this.prisma
      .$transaction(async (tx) => {
        const document = existing
          ? existing
          : await tx.document.create({
              data: {
                id: documentId,
                slug: canonicalDocumentSlug(body.title.trim(), documentId),
                spaceId: body.spaceId,
                categoryId: body.categoryId || null,
                sensitive,
                watermarkPosition,
                suppressEmailNotifications,
                status: scan.status === "CLEAN" ? "DRAFT" : "QUARANTINED",
              },
            });
        if (!document) throw new NotFoundException("Document not found");
        const latest = await tx.documentVersion.findFirst({
          where: { documentId, locale: body.locale },
          orderBy: { version: "desc" },
          include: { storedFile: true },
        });
        if (latest?.id !== comparison.previousId)
          throw new ConflictException(
            "Another version was uploaded; refresh and retry",
          );
        if (existing)
          await tx.document.update({
            where: { id: documentId },
            data: {
              suppressEmailNotifications,
              status: scan.status === "CLEAN" ? "DRAFT" : "QUARANTINED",
            },
          });
        const automatedChange = comparison.change;
        const storedFile = await tx.storedFile.create({
          data: {
            objectKey,
            originalName: basename(file.originalname).replace(/[\r\n]/g, "_"),
            mimeType: file.mimetype,
            size: BigInt(file.size),
            sha256: createHash("sha256").update(file.buffer).digest("hex"),
            scans: {
              create: {
                status: scan.status,
                signature: "signature" in scan ? scan.signature : null,
                scannedAt: new Date(),
              },
            },
          },
        });
        await tx.documentVersion.create({
          data: {
            ...(receipt ? { id: receipt.id } : {}),
            documentId,
            locale: body.locale,
            version: (latest?.version || 0) + 1,
            // Drafts are minor versions until publication makes them major.
            versionMajor: latest?.versionMajor ?? 0,
            versionMinor: (latest?.versionMinor ?? 0) + 1,
            storedFileId: storedFile.id,
            changeSummary:
              body.changeSummary?.trim() || automatedChange.summary,
            changeDetails: {
              ...automatedChange.details,
              ...(receipt ? { uploadRequestHash: receipt.fingerprint } : {}),
            },
          },
        });
        await tx.documentTranslation.upsert({
          where: { documentId_locale: { documentId, locale: body.locale } },
          update: {
            title: body.title.trim(),
            ...(body.description !== undefined
              ? { description: body.description?.trim() || null }
              : {}),
          },
          create: {
            documentId,
            locale: body.locale,
            title: body.title.trim(),
            description: body.description?.trim() || null,
          },
        });
        return tx.document.findUnique({
          where: { id: documentId },
          include: { translations: true, versions: true },
        });
      })
      .catch(async (error) => {
        const completed = await findUploadReceipt(this.prisma, receipt);
        if (completed) {
          if (completed.objectKey !== objectKey)
            await this.storage.removeObject(objectKey).catch(() => undefined);
          replayed = true;
          return completed.document;
        }
        await this.storage.removeObject(objectKey).catch(() => undefined);
        throw error;
      });
    if (!replayed)
      await this.audit.record(
        req,
        "document.upload",
        `document:${documentId}`,
        scan.status === "CLEAN" ? "success" : "failure",
        {
          locale: body.locale,
          scanStatus: scan.status,
          size: file.size,
          sha256: createHash("sha256").update(file.buffer).digest("hex"),
          notificationSuppressed: suppressEmailNotifications,
        },
        { notify: !suppressEmailNotifications },
      );
    return result;
  }

  @Post(":id/publish")
  async publish(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
      include: {
        versions: { include: { storedFile: { include: { scans: true } } } },
      },
    });
    if (!document) throw new NotFoundException();
    if (
      (document.versions.length === 0 && !document.externalUrl) ||
      document.versions.some(
        (version) =>
          !version.storedFile.scans.some((scan) => scan.status === "CLEAN"),
      )
    ) {
      throw new ConflictException(
        "Every document version must pass antivirus scanning",
      );
    }
    const distributedFiles = await this.watermark.prepareForPublication(id);
    const publication = await publishWithReview(
      this.prisma,
      id,
      document.versions
        .slice()
        .sort(
          (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
        )[0]?.id || null,
      !document.publishedAt,
      new Date(),
      {
        request: req,
        action: "document.publish",
        details: distributedFiles.length ? { distributedFiles } : undefined,
        notify: !document.suppressEmailNotifications,
      },
    );
    const updated = publication.document;
    for (const event of publication.events) await this.audit.committed(event);
    return updated;
  }

  @Put(":id/status")
  async changeStatus(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: DocumentStatusDto,
  ) {
    const document = await this.prisma.document.findFirst({
      where: { id, deletedAt: null },
    });
    if (!document) throw new NotFoundException();
    if (document.status === "QUARANTINED")
      throw new ConflictException("Quarantined documents cannot change status");
    if (document.status === body.status) return document;
    if (body.status === "PUBLISHED") return this.publish(req, id);
    if (body.status === "ARCHIVED") return this.archive(req, id);
    if (document.status === "ARCHIVED") return this.restore(req, id);
    const updated = await this.prisma.$transaction(async (tx) => {
      const changed = await tx.document.updateMany({
        where: { id, deletedAt: null, status: document.status },
        data: { status: "DRAFT" },
      });
      if (changed.count !== 1)
        throw new ConflictException("Document changed; refresh and retry");
      return tx.document.findUnique({ where: { id } });
    });
    await this.audit.record(req, "document.draft", `document:${id}`, "success");
    return updated;
  }

  @Post(":id/archive")
  async archive(@Req() req: IsmsRequest, @Param("id") id: string) {
    const updated = await this.prisma.document.update({
      where: { id },
      data: { status: "ARCHIVED" },
    });
    await this.audit.record(
      req,
      "document.archive",
      `document:${id}`,
      "success",
    );
    return updated;
  }

  @Post(":id/restore")
  async restore(@Req() req: IsmsRequest, @Param("id") id: string) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const restored = await tx.document.updateMany({
        where: { id, deletedAt: null, status: "ARCHIVED" },
        data: { status: "DRAFT" },
      });
      if (restored.count !== 1)
        throw new NotFoundException("Archived document not found");
      return tx.document.findUnique({ where: { id } });
    });
    await this.audit.record(
      req,
      "document.restore",
      `document:${id}`,
      "success",
    );
    return updated;
  }

  @Delete(":id")
  async remove(@Req() req: IsmsRequest, @Param("id") id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: {
        translations: { select: { title: true, locale: true } },
        versions: {
          include: {
            storedFile: { select: { id: true, objectKey: true } },
            distributedStoredFile: {
              select: { id: true, objectKey: true },
            },
          },
        },
        reviews: { select: { id: true, evidenceObjectKey: true } },
        retentionPolicy: {
          select: { legalHold: true, retentionUntil: true },
        },
      },
    });
    if (!document) throw new NotFoundException();
    const retention = document.retentionPolicy;
    if (
      retention &&
      (retention.legalHold ||
        (retention.retentionUntil && retention.retentionUntil > new Date()))
    )
      throw new ConflictException(
        "Legal hold or retention period: use the retention destruction workflow",
      );
    const storedFiles = Array.from(
      new Map(
        document.versions.flatMap((version) =>
          [version.storedFile, version.distributedStoredFile]
            .filter((file): file is { id: string; objectKey: string } =>
              Boolean(file),
            )
            .map((file) => [file.id, file] as const),
        ),
      ).values(),
    );
    const storedFileIds = storedFiles.map((file) => file.id);
    await this.prisma.$transaction([
      this.prisma.userNotification.deleteMany({
        where: {
          resourceType: "document-review",
          resourceId: { in: document.reviews.map((review) => review.id) },
        },
      }),
      this.prisma.applicationSetting.deleteMany({
        where: { key: `document-annual-review:${id}` },
      }),
      this.prisma.antivirusScan.deleteMany({
        where: { storedFileId: { in: storedFileIds } },
      }),
      this.prisma.documentVersion.deleteMany({ where: { documentId: id } }),
      this.prisma.documentTranslation.deleteMany({ where: { documentId: id } }),
      this.prisma.document.delete({ where: { id } }),
      this.prisma.storedFile.deleteMany({
        where: {
          id: { in: storedFileIds },
          sourceVersions: { none: {} },
          distributedVersions: { none: {} },
        },
      }),
    ]);
    const cleanupResults = await Promise.allSettled([
      ...storedFiles.map((file) => this.storage.removeObject(file.objectKey)),
      ...document.reviews.flatMap((review) =>
        review.evidenceObjectKey
          ? [this.storage.removeObject(review.evidenceObjectKey)]
          : [],
      ),
    ]);
    const storageCleanupFailures = cleanupResults.filter(
      (result) => result.status === "rejected",
    ).length;
    await this.audit.record(
      req,
      "document.delete",
      `document:${id}`,
      storageCleanupFailures === 0 ? "success" : "failure",
      {
        translations: document.translations,
        deletedVersions: document.versions.length,
        storageCleanupFailures,
      },
    );
    return {
      deleted: true,
      deletedVersions: document.versions.length,
      storageCleanupFailures,
    };
  }
}

@ApiTags("directory administration")
@AdminOnly()
@Controller("admin/directory-connections")
export class DirectoryController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  list() {
    return this.prisma.directoryConnection.findMany({
      select: {
        id: true,
        name: true,
        domain: true,
        primaryHost: true,
        secondaryHost: true,
        port: true,
        protocol: true,
        baseDn: true,
        userBaseDn: true,
        groupBaseDn: true,
        bindDn: true,
        userFilter: true,
        groupFilter: true,
        loginAttribute: true,
        usernameAttribute: true,
        groupAttribute: true,
        emailAttribute: true,
        nestedGroups: true,
        syncIntervalMinutes: true,
        timeoutMs: true,
        retries: true,
        enabled: true,
        caCertificateId: true,
        lastTestAt: true,
        lastTestStatus: true,
        createdAt: true,
        updatedAt: true,
        syncJobs: {
          orderBy: { startedAt: "desc" as const },
          take: 1,
          select: {
            id: true,
            status: true,
            details: true,
            startedAt: true,
            finishedAt: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });
  }

  @Get("groups/search")
  searchGroups(@Query("q") query = "") {
    return this.directory.searchGroups(query);
  }

  @Post("purge")
  async purge(@Req() req: IsmsRequest) {
    const result = await this.directory.purgeSynchronizedGroups();
    await this.audit.record(
      req,
      "directory.purge",
      "directory-groups:synchronized",
      "success",
      result,
    );
    return result;
  }

  @Post()
  async create(@Req() req: IsmsRequest, @Body() body: DirectoryConnectionDto) {
    if (!body.bindSecret)
      throw new BadRequestException("bindSecret is required");
    try {
      validateDirectoryHosts(
        body.protocol,
        body.primaryHost,
        body.secondaryHost,
      );
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    if (body.protocol === "LDAPS" && !body.caCertificateId)
      throw new BadRequestException("LDAPS requires a CA certificate");
    const connection = await this.prisma.directoryConnection.create({
      data: {
        name: body.name,
        domain: body.domain,
        primaryHost: body.primaryHost,
        secondaryHost: body.secondaryHost || null,
        port: body.port,
        protocol: body.protocol,
        baseDn: body.baseDn,
        userBaseDn: body.userBaseDn || null,
        groupBaseDn: body.groupBaseDn || null,
        bindDn: body.bindDn,
        userFilter: body.userFilter,
        groupFilter: body.groupFilter,
        loginAttribute: body.loginAttribute,
        usernameAttribute: body.usernameAttribute,
        groupAttribute: body.groupAttribute,
        emailAttribute: body.emailAttribute,
        nestedGroups: body.nestedGroups,
        syncIntervalMinutes: body.syncIntervalMinutes,
        timeoutMs: body.timeoutMs,
        retries: body.retries,
        enabled: body.enabled,
        caCertificateId: body.caCertificateId || null,
        encryptedBindSecret: this.crypto.encrypt(body.bindSecret),
      },
      select: {
        id: true,
        name: true,
        protocol: true,
        primaryHost: true,
        enabled: true,
      },
    });
    await this.audit.record(
      req,
      "directory.create",
      `directory:${connection.id}`,
      "success",
      { name: connection.name, protocol: connection.protocol },
    );
    return connection;
  }

  @Put(":id")
  async update(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: DirectoryConnectionDto,
  ) {
    const existing = await this.prisma.directoryConnection.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException();
    try {
      validateDirectoryHosts(
        body.protocol,
        body.primaryHost,
        body.secondaryHost,
      );
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    if (body.protocol === "LDAPS" && !body.caCertificateId)
      throw new BadRequestException("LDAPS requires a CA certificate");
    const connection = await this.prisma.directoryConnection.update({
      where: { id },
      data: {
        name: body.name,
        domain: body.domain,
        primaryHost: body.primaryHost,
        secondaryHost: body.secondaryHost || null,
        port: body.port,
        protocol: body.protocol,
        baseDn: body.baseDn,
        userBaseDn: body.userBaseDn || null,
        groupBaseDn: body.groupBaseDn || null,
        bindDn: body.bindDn,
        userFilter: body.userFilter,
        groupFilter: body.groupFilter,
        loginAttribute: body.loginAttribute,
        usernameAttribute: body.usernameAttribute,
        groupAttribute: body.groupAttribute,
        emailAttribute: body.emailAttribute,
        nestedGroups: body.nestedGroups,
        syncIntervalMinutes: body.syncIntervalMinutes,
        timeoutMs: body.timeoutMs,
        retries: body.retries,
        enabled: body.enabled,
        caCertificateId: body.caCertificateId || null,
        ...(body.bindSecret
          ? { encryptedBindSecret: this.crypto.encrypt(body.bindSecret) }
          : {}),
      },
      select: {
        id: true,
        name: true,
        protocol: true,
        primaryHost: true,
        enabled: true,
      },
    });
    await this.audit.record(
      req,
      "directory.update",
      `directory:${id}`,
      "success",
      { name: connection.name, protocol: connection.protocol },
    );
    return connection;
  }

  @Delete(":id")
  async remove(@Req() req: IsmsRequest, @Param("id") id: string) {
    const existing = await this.prisma.directoryConnection.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException();
    await this.prisma.directoryConnection.update({
      where: { id },
      data: { enabled: false },
    });
    await this.audit.record(
      req,
      "directory.disable",
      `directory:${id}`,
      "success",
    );
    return { disabled: true };
  }

  @Post(":id/test")
  async test(@Req() req: IsmsRequest, @Param("id") id: string) {
    const result = await this.directory.test(id);
    await this.audit.record(
      req,
      "directory.test",
      `directory:${id}`,
      result.status === "SUCCESS" ? "success" : "failure",
      {
        status: result.status,
        durationMs: result.durationMs,
      },
    );
    return result;
  }

  @Post(":id/synchronize")
  async synchronize(@Req() req: IsmsRequest, @Param("id") id: string) {
    const result = await this.directory.synchronize(id);
    await this.audit.record(
      req,
      "directory.sync",
      `directory:${id}`,
      result.status === "SUCCESS" ? "success" : "failure",
      { status: result.status },
    );
    return result;
  }

  @Get(":id/jobs")
  jobs(@Param("id") id: string) {
    return this.prisma.directorySyncJob.findMany({
      where: { connectionId: id },
      orderBy: { startedAt: "desc" },
      take: 100,
    });
  }
}

@ApiTags("certificates")
@AdminOnly()
@Controller("admin/certificates")
export class CertificatesController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  async list() {
    const records = await this.prisma.trustedCaCertificate.findMany({
      select: {
        ...certificateSelection,
        connections: { select: { id: true, name: true, enabled: true } },
      },
      orderBy: { name: "asc" },
    });
    return records.map((record) => ({
      ...record,
      status: certificateStatus(record.validFrom, record.validTo),
      inUse: record.connections.some((connection) => connection.enabled),
    }));
  }

  @Post()
  async create(@Req() req: IsmsRequest, @Body() body: ImportCertificateDto) {
    let certificates;
    try {
      certificates = parseCaCertificates(body);
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
    const existing = await this.prisma.trustedCaCertificate.findMany({
      select: { fingerprintSha256: true },
    });
    const existingFingerprints = new Set(
      existing.map((certificate) => certificate.fingerprintSha256),
    );
    const uniqueCertificates = certificates.filter((certificate, index) => {
      const fingerprint = createHash("sha256")
        .update(certificate.raw)
        .digest("hex");
      return (
        !existingFingerprints.has(fingerprint) &&
        certificates.findIndex(
          (candidate) =>
            createHash("sha256").update(candidate.raw).digest("hex") ===
            fingerprint,
        ) === index
      );
    });
    if (!uniqueCertificates.length)
      throw new ConflictException("Duplicate certificate");
    if (existing.length + uniqueCertificates.length > 2) {
      throw new ConflictException(
        `The file contains ${uniqueCertificates.length} new CA certificates, but only ${2 - existing.length} slot(s) remain`,
      );
    }

    const records = await this.prisma.$transaction(
      uniqueCertificates.map((certificate, index) => {
        const fingerprintSha256 = createHash("sha256")
          .update(certificate.raw)
          .digest("hex");
        const suffix =
          uniqueCertificates.length > 1
            ? ` (${index + 1}/${uniqueCertificates.length})`
            : "";
        return this.prisma.trustedCaCertificate.create({
          data: {
            id: randomUUID(),
            name: `${body.name.trim()}${suffix}`,
            subject: certificate.subject,
            issuer: certificate.issuer,
            serialNumber: certificate.serialNumber,
            fingerprintSha256,
            validFrom: new Date(certificate.validFrom),
            validTo: new Date(certificate.validTo),
            pem: certificate.toString(),
          },
          select: certificateSelection,
        });
      }),
    );
    await this.audit.record(
      req,
      "certificate.import",
      `certificates:${records.map((record) => record.id).join(",")}`,
      "success",
      {
        count: records.length,
        fingerprintsSha256: records.map((record) => record.fingerprintSha256),
      },
    );
    return records.map((record) => ({
      ...record,
      status: certificateStatus(record.validFrom, record.validTo),
      inUse: false,
    }));
  }

  @Get(":id/public")
  async downloadPublic(@Param("id") id: string, @Res() response: Response) {
    const record = await this.prisma.trustedCaCertificate.findUnique({
      where: { id },
    });
    if (!record) throw new NotFoundException();
    const safeName = record.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    response
      .type("application/x-pem-file")
      .attachment(`${safeName}.pem`)
      .send(record.pem);
  }

  @Post(":id/test")
  async test(@Req() req: IsmsRequest, @Param("id") id: string) {
    const record = await this.prisma.trustedCaCertificate.findUnique({
      where: { id },
    });
    if (!record) throw new NotFoundException();
    const status = certificateStatus(record.validFrom, record.validTo);
    await this.audit.record(
      req,
      "certificate.test",
      `certificate:${id}`,
      status === "valid" || status === "expiring-soon" ? "success" : "failure",
      { status },
    );
    return { id, status, validFrom: record.validFrom, validTo: record.validTo };
  }

  @Delete(":id")
  async remove(@Req() req: IsmsRequest, @Param("id") id: string) {
    const record = await this.prisma.trustedCaCertificate.findUnique({
      where: { id },
      include: {
        connections: { select: { id: true, name: true, enabled: true } },
      },
    });
    if (!record) throw new NotFoundException();
    const affectedConnections = record.connections.filter(
      (connection) => connection.enabled,
    );
    await this.prisma.$transaction([
      this.prisma.directoryConnection.updateMany({
        where: { caCertificateId: id },
        data: { enabled: false, caCertificateId: null },
      }),
      this.prisma.trustedCaCertificate.delete({ where: { id } }),
    ]);
    await this.audit.record(
      req,
      "certificate.delete",
      `certificate:${id}`,
      "success",
      {
        fingerprintSha256: record.fingerprintSha256,
        disabledConnections: affectedConnections.map(
          (connection) => connection.id,
        ),
      },
    );
    return { deleted: true, disabledConnections: affectedConnections };
  }
}
