import { describe, expect, it, vi } from "vitest";
import { ConflictException } from "@nestjs/common";
import {
  SensitiveApprovalService,
  withExpiry,
} from "./sensitive-approval.service";
import { GovernanceController } from "./governance.controller";

type Row = Record<string, unknown>;
const request = { identity: { username: "alice", groups: [] } } as never;

function setup() {
  const approvals: Row[] = [];
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) =>
      value && typeof value === "object" && "gte" in value
        ? row[key] instanceof Date && (row[key] as Date) >= (value.gte as Date)
        : row[key] === value,
    );
  const prisma = {
    sensitiveOperationApproval: {
      findFirst: vi.fn(async ({ where }: { where: Row }) =>
        approvals.find((row) => matches(row, where)),
      ),
      create: vi.fn(async ({ data }: { data: Row }) => {
        const row = {
          details: null,
          ...data,
          id: `a${approvals.length + 1}`,
          status: "PENDING",
          createdAt: new Date(),
        };
        approvals.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: { where: Row; data: Row }) =>
        Object.assign(approvals.find((row) => matches(row, where))!, data),
      ),
    },
    adminAccount: { findMany: vi.fn().mockResolvedValue([]) },
    document: { findFirst: vi.fn().mockResolvedValue({ id: "doc" }) },
    retentionPolicy: {
      findUnique: vi.fn().mockResolvedValue({ id: "policy" }),
      upsert: vi.fn().mockResolvedValue({ id: "policy", documentId: "doc" }),
    },
  };
  const gate = new SensitiveApprovalService(
    prisma as never,
    { enqueue: vi.fn() } as never,
  );
  const governance = new GovernanceController(
    prisma as never,
    { record: vi.fn() } as never,
    gate,
    {} as never,
    {} as never,
    {} as never,
  );
  const approve = (daysAgo = 0) =>
    Object.assign(approvals.at(-1)!, {
      status: "APPROVED",
      approvedAt: new Date(Date.now() - daysAgo * 86_400_000),
    });
  return { approvals, prisma, governance, approve };
}

const asked = {
  documentId: "doc",
  legalHold: false,
  retentionUntil: "2035-01-01",
  reason: "Legal period",
};

describe("retention approval is bound to the requested change", () => {
  it.each([
    ["another date", { retentionUntil: "2027-01-01" }],
    ["a legal hold", { legalHold: true }],
    ["another reason", { reason: "Something else" }],
  ])("does not authorize %s", async (_label, change) => {
    const h = setup();
    await expect(
      h.governance.saveRetention(request, asked),
    ).rejects.toBeInstanceOf(ConflictException);
    h.approve();
    await expect(
      h.governance.saveRetention(request, { ...asked, ...change }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.prisma.retentionPolicy.upsert).not.toHaveBeenCalled();
    // The new request is separate: the first approval stays for its own content.
    expect(h.approvals.map((row) => row.status)).toEqual([
      "APPROVED",
      "PENDING",
    ]);
  });

  it("authorizes exactly the approved change, once", async () => {
    const h = setup();
    await expect(h.governance.saveRetention(request, asked)).rejects.toThrow();
    expect(JSON.parse(h.approvals[0].details as string)).toEqual({
      retentionUntil: "2035-01-01T00:00:00.000Z",
      legalHold: false,
      reason: "Legal period",
    });
    h.approve();
    await h.governance.saveRetention(request, {
      ...asked,
      reason: "  Legal period ",
    });
    expect(h.prisma.retentionPolicy.upsert).toHaveBeenCalledTimes(1);
    expect(h.approvals[0].status).toBe("EXECUTED");
    await expect(h.governance.saveRetention(request, asked)).rejects.toThrow();
  });

  it.each([
    [6.9, 1],
    [7.1, 0],
  ])("applies an approval decided %s days ago %s time(s)", async (days, n) => {
    const h = setup();
    await expect(h.governance.saveRetention(request, asked)).rejects.toThrow();
    h.approve(days);
    await h.governance.saveRetention(request, asked).catch(() => {});
    expect(h.prisma.retentionPolicy.upsert).toHaveBeenCalledTimes(n);
    // Once expired, the same change opens a new request.
    expect(h.approvals).toHaveLength(2 - n);
  });

  it("gives an expiry date to approved requests only", () => {
    const approvedAt = new Date("2026-12-01T00:00:00Z");
    expect(withExpiry({ status: "APPROVED", approvedAt }).expiresAt).toEqual(
      new Date("2026-12-08T00:00:00Z"),
    );
    expect(withExpiry({ status: "EXECUTED", approvedAt }).expiresAt).toBeNull();
  });

  it("ignores an approval granted without details", async () => {
    const h = setup();
    h.approvals.push({
      id: "old",
      operation: "RETENTION_CHANGE",
      targetType: "DOCUMENT",
      targetId: "doc",
      requestedBy: "alice",
      status: "APPROVED",
      details: null,
    });
    await expect(h.governance.saveRetention(request, asked)).rejects.toThrow();
    expect(h.prisma.retentionPolicy.upsert).not.toHaveBeenCalled();
  });
});
