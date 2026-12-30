import { ConflictException, Injectable } from "@nestjs/common";
import { NotificationService } from "./notification.service";
import { PrismaService } from "./prisma.service";
import type { IsmsRequest } from "./types";

export const requiresIndependentApproval = (
  operation: string,
  targetType: string,
) =>
  !(
    operation === "BROAD_PRIVILEGE" &&
    ["ADMIN_ACCOUNT", "ADMIN_DIRECTORY_GROUP"].includes(targetType)
  );

export const APPROVAL_VALIDITY_DAYS = 7;
const validityMs = APPROVAL_VALIDITY_DAYS * 24 * 60 * 60 * 1000;

// An approval that is not used within the validity period has to be requested again.
export const withExpiry = <
  T extends { status: string; approvedAt: Date | null },
>(
  approval: T,
) => ({
  ...approval,
  expiresAt:
    approval.status === "APPROVED" && approval.approvedAt
      ? new Date(approval.approvedAt.getTime() + validityMs)
      : null,
});

@Injectable()
export class SensitiveApprovalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  private async notifyApprovers(approval: {
    id: string;
    requestedBy: string;
    createdAt: Date;
  }) {
    const now = new Date();
    const accounts = await this.prisma.adminAccount.findMany({
      where: {
        active: true,
        role: "ADMIN",
        AND: [
          { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
          { OR: [{ validUntil: null }, { validUntil: { gt: now } }] },
        ],
      },
      select: { username: true },
    });
    const identities = [
      ...new Set(accounts.map((item) => item.username)),
    ].filter(
      (identity) =>
        identity.toLowerCase() !== approval.requestedBy.toLowerCase(),
    );
    if (identities.length)
      await this.prisma.userNotification.createMany({
        data: identities.map((identity) => ({
          identity,
          title: "Approval required",
          message: `${approval.requestedBy} requested approval.`,
          mandatory: true,
          resourceType: "sensitive-approval",
          resourceId: approval.id,
        })),
      });
    try {
      await this.notifications.enqueue(
        {
          action: "sensitive-approval.request",
          resource: "sensitive-approval:" + approval.id,
          actor: approval.requestedBy,
          at: approval.createdAt.toISOString(),
        },
        "approval-" + approval.id,
      );
    } catch {
      process.stderr.write(
        JSON.stringify({
          level: "error",
          event: "notification.enqueue.failed",
          resource: "sensitive-approval:" + approval.id,
        }) + "\n",
      );
    }
  }

  async require(
    req: IsmsRequest,
    operation:
      | "PERMANENT_DELETE"
      | "BROAD_PRIVILEGE"
      | "RETENTION_CHANGE"
      | "SENSITIVE_EXPORT",
    targetType: string,
    targetId: string,
    reason: string,
    details: string | null = null,
  ) {
    if (!requiresIndependentApproval(operation, targetType)) return "";
    if (operation === "BROAD_PRIVILEGE") {
      const [accounts, groups] = await Promise.all([
        this.prisma.adminAccount.count({ where: { active: true } }),
        this.prisma.adminDirectoryGroup.count({ where: { active: true } }),
      ]);
      if (accounts + groups <= 1) return "";
    }
    const approved = await this.prisma.sensitiveOperationApproval.findFirst({
      where: {
        operation,
        targetType,
        targetId,
        details,
        requestedBy: req.identity.username,
        status: "APPROVED",
        approvedAt: { gte: new Date(Date.now() - validityMs) },
      },
      orderBy: { approvedAt: "desc" },
    });
    if (approved) return approved.id;
    const pending = await this.prisma.sensitiveOperationApproval.findFirst({
      where: {
        operation,
        targetType,
        targetId,
        details,
        requestedBy: req.identity.username,
        status: "PENDING",
      },
    });
    const approval =
      pending ||
      (await this.prisma.sensitiveOperationApproval.create({
        data: {
          operation,
          targetType,
          targetId,
          requestedBy: req.identity.username,
          reason,
          details,
        },
      }));
    if (!pending) await this.notifyApprovers(approval);
    throw new ConflictException({
      message: "A second administrator must approve this sensitive operation",
      approvalRequired: true,
      approvalId: approval.id,
    });
  }

  execute(id: string) {
    if (!id) return Promise.resolve(null);
    return this.prisma.sensitiveOperationApproval.update({
      where: { id },
      data: { status: "EXECUTED" },
    });
  }
}
