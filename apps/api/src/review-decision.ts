import { ConflictException } from "@nestjs/common";
import type { PrismaService } from "./prisma.service";
import type { ReviewDecisionDto } from "./governance.dto";
import { reviewSettings } from "./review-settings";

export async function recordReviewDecision(
  prisma: PrismaService,
  id: string,
  documentId: string,
  body: ReviewDecisionDto,
  actor: string,
) {
  const result = await prisma.$transaction(async (tx) => {
    const closed = body.status !== "IN_REVIEW";
    const decidedAt = closed ? new Date() : null;
    const changed = await tx.documentReview.updateMany({
      where: { id, status: { in: ["PENDING", "IN_REVIEW"] } },
      data: {
        status: body.status,
        decisionComment: body.comment.trim(),
        decidedBy: closed ? actor : null,
        decidedAt,
      },
    });
    if (changed.count !== 1)
      throw new ConflictException("Review already closed");
    const review = await tx.documentReview.findUniqueOrThrow({ where: { id } });
    // A decision applies to the version that was examined. If a newer one
    // exists, close this review and open one for the current version.
    if (closed && review.versionId) {
      const reviewed = await tx.documentVersion.findUnique({
        where: { id: review.versionId },
        select: { locale: true },
      });
      const latest = reviewed
        ? await tx.documentVersion.findFirst({
            where: { documentId, locale: reviewed.locale },
            orderBy: { version: "desc" },
            select: { id: true },
          })
        : null;
      if (latest && latest.id !== review.versionId) {
        await tx.documentReview.update({
          where: { id },
          data: {
            status: "CANCELLED",
            decisionComment: "Superseded by a newer version",
          },
        });
        await tx.documentReview.create({
          data: {
            documentId,
            versionId: latest.id,
            owner: review.owner,
            reviewer: review.reviewer,
            approver: review.approver,
            dueAt: review.dueAt,
            automaticAnnual: review.automaticAnnual,
            automaticPublication: review.automaticPublication,
          },
        });
        return { review, archived: false, superseded: true };
      }
    }
    let archived = false;
    if (body.status === "REJECTED") {
      const result = await tx.document.updateMany({
        where: { id: documentId, status: { not: "ARCHIVED" }, deletedAt: null },
        data: { status: "ARCHIVED" },
      });
      archived = result.count === 1;
      await tx.documentReview.updateMany({
        where: {
          documentId,
          id: { not: id },
          status: { in: ["PENDING", "IN_REVIEW"] },
        },
        data: {
          status: "CANCELLED",
          decisionComment: "Closed after document rejection",
          decidedBy: actor,
          decidedAt,
        },
      });
    }
    if (
      body.status === "APPROVED" &&
      (review.automaticAnnual || review.automaticPublication) &&
      review.versionId
    ) {
      const { intervalDays } = await reviewSettings(tx);
      const annualReviewDueAt = new Date(
        decidedAt!.getTime() + intervalDays * 86400000,
      );
      await tx.documentVersion.update({
        where: { id: review.versionId },
        data: {
          annualReviewDueAt,
          annualReviewNotifiedAt: null,
          annualReviewReminderAt: null,
          annualReviewOverdueAt: null,
        },
      });
    }
    return { review, archived };
    return { review, archived, superseded: false };
  });
  // Thrown after the commit so that the replacement review is kept.
  if (result.superseded)
    throw new ConflictException(
      "A newer version exists: a new review has been opened for it",
    );
  return { review: result.review, archived: result.archived };
}
