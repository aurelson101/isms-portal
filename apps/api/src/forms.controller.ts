import {
  Body,
  Delete,
  Header,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { Allow, IsInt, Min } from "class-validator";
import { FormsService } from "./forms.service";
import { ApproverOnly } from "./security";
import { AuditService } from "./audit.service";
import { DirectoryService } from "./directory.service";
import type { IsmsRequest } from "./types";
import { content, grade } from "./forms-model";
class FormDto {
  @Allow() revision?: unknown;
  @Allow() source?: unknown;
  @Allow() languages?: unknown;
  @Allow() content?: unknown;
  @Allow() translations?: unknown;
  @Allow() recipients?: unknown;
  @Allow() settings?: unknown;
}
class RecipientGroupDto {
  @Allow() connectionId?: unknown;
  @Allow() distinguishedName?: unknown;
}
class RevisionDto {
  @IsInt() @Min(1) revision!: number;
}
class LinkDto extends RevisionDto {
  @Allow() slug?: unknown;
}
class CampaignDto {
  @Allow() name?: unknown;
}
class SubmissionDto {
  @Allow() campaign?: unknown;
  @Allow() locale?: unknown;
  @Allow() answers?: unknown;
}
class ScheduleDto extends RevisionDto {
  @Allow() at?: unknown;
  @Allow() timezone?: unknown;
}
class ActivityDto {
  @Allow() campaign?: unknown;
  @Allow() event?: unknown;
}
class PreviewDto {
  @Allow() content?: unknown;
  @Allow() answers?: unknown;
}

@ApproverOnly()
@Controller("admin/forms")
export class FormsAdminController {
  constructor(
    private readonly forms: FormsService,
    private readonly audit: AuditService,
    private readonly directory: DirectoryService,
  ) {}
  @Get() list() {
    return this.forms.list();
  }
  @Post("preview") preview(@Body() body: PreviewDto) {
    return grade(content(body.content), body.answers);
  }
  @Get("recipients") directoryUsers(@Query("q") q = "") {
    return this.directory.searchUsers(q);
  }
  @Get("recipient-groups") directoryGroups(@Query("q") q = "") {
    return this.directory.searchGroups(q, true);
  }
  @Post("recipient-group-members") groupMembers(
    @Body() body: RecipientGroupDto,
  ) {
    return this.directory.formGroupRecipients(
      body.connectionId as string,
      body.distinguishedName as string,
    );
  }
  @Get(":id") get(@Param("id") id: string) {
    return this.forms.read(id);
  }
  @Post()
  async create(@Req() req: IsmsRequest, @Body() body: FormDto) {
    const result = await this.forms.save(body, req.identity.username);
    await this.audit.record(req, "form.create", `form:${result.id}`, "success");
    return result;
  }
  @Put(":id")
  async update(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: FormDto,
  ) {
    const result = await this.forms.save(body, req.identity.username, id);
    await this.audit.record(req, "form.update", `form:${id}`, "success");
    return result;
  }
  @Put(":id/link") async renameLink(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: LinkDto,
  ) {
    const result = await this.forms.renameLink(id, body.revision, body.slug);
    await this.audit.record(
      req,
      "form.link.rename",
      `form:${result.id}`,
      "success",
      { slug: result.slug },
    );
    return result;
  }
  @Post(":id/publish")
  async publish(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: RevisionDto,
  ) {
    const result = await this.forms.status(id, body.revision, "published");
    await this.audit.record(req, "form.publish", `form:${id}`, "success");
    return result;
  }
  @Post(":id/close")
  async close(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: RevisionDto,
  ) {
    const result = await this.forms.status(id, body.revision, "closed");
    await this.audit.record(req, "form.close", `form:${id}`, "success");
    return result;
  }
  @Post(":id/send")
  async send(@Req() req: IsmsRequest, @Param("id") id: string) {
    const result = await this.forms.send(id);
    await this.audit.record(req, "form.send", `form:${id}`, "success");
    return result;
  }
  @Get(":id/reminders") reminderPreview(@Param("id") id: string) {
    return this.forms.reminderPreview(id);
  }
  @Post(":id/reminders") async remind(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: FormDto,
  ) {
    const result = await this.forms.remind(id, body.recipients);
    await this.audit.record(
      req,
      "form.remind",
      `form:${id}`,
      "success",
      result,
    );
    return result;
  }
  @Get(":id/comparison") comparison(@Param("id") id: string) {
    return this.forms.comparison(id);
  }
  @Post(":id/campaigns")
  async createCampaign(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: CampaignDto,
  ) {
    const campaign = await this.forms.createCampaign(id, body.name);
    await this.audit.record(
      req,
      "form.campaign.create",
      `form:${id}`,
      "success",
    );
    return campaign;
  }
  @Post(":id/campaigns/:campaign/revoke")
  async revokeCampaign(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Param("campaign", new ParseUUIDPipe({ version: "4" })) campaign: string,
  ) {
    const result = await this.forms.deactivateCampaign(id, campaign, false);
    await this.audit.record(
      req,
      "form.campaign.revoke",
      `form:${id}/campaign:${campaign}`,
      "success",
    );
    return result;
  }
  @Delete(":id/campaigns/:campaign")
  async deleteCampaign(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Param("campaign", new ParseUUIDPipe({ version: "4" })) campaign: string,
  ) {
    const result = await this.forms.deactivateCampaign(id, campaign, true);
    await this.audit.record(
      req,
      "form.campaign.delete",
      `form:${id}/campaign:${campaign}`,
      "success",
    );
    return result;
  }
  @Get(":id/results") results(@Param("id") id: string) {
    return this.forms.results(id);
  }
  @Post(":id/archive") async archive(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: RevisionDto,
  ) {
    const result = await this.forms.lifecycle(id, body.revision, "archive");
    await this.audit.record(req, "form.archive", `form:${id}`, "success");
    return result;
  }
  @Post(":id/restore") async restore(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: RevisionDto,
  ) {
    const result = await this.forms.lifecycle(id, body.revision, "restore");
    await this.audit.record(req, "form.restore", `form:${id}`, "success");
    return result;
  }
  @Delete(":id") async remove(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: RevisionDto,
  ) {
    const result = await this.forms.lifecycle(id, body.revision, "delete");
    await this.audit.record(req, "form.delete", `form:${id}`, "success");
    return result;
  }
  @Put(":id/schedule") async schedule(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: ScheduleDto,
  ) {
    const result = await this.forms.schedule(
      id,
      body.revision,
      body.at,
      body.timezone,
    );
    await this.audit.record(req, "form.schedule", `form:${id}`, "success", {
      at: body.at,
      timezone: body.timezone,
    });
    return result;
  }
  @Get(":id/email-preview")
  @Header("Content-Type", "text/html; charset=utf-8")
  @Header(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'self'; sandbox",
  )
  async email(@Param("id") id: string) {
    return this.forms.invitation(await this.forms.read(id)).html;
  }
}

@Controller("forms")
export class FormsParticipantController {
  constructor(
    private readonly forms: FormsService,
    private readonly audit: AuditService,
  ) {}
  @Get("history/me")
  @Header("Cache-Control", "private, no-store")
  history(@Req() req: IsmsRequest) {
    return this.forms.responseHistory(req.identity.username);
  }
  @Get("history/me/:id")
  @Header("Cache-Control", "private, no-store")
  ownResponse(@Req() req: IsmsRequest, @Param("id") id: string) {
    return this.forms.ownResponse(id, req.identity.username);
  }
  @Get(":id")
  @Header("Cache-Control", "private, no-store")
  get(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Query("locale") selected?: string,
    @Query("campaign") campaign?: string,
  ) {
    return this.forms.participant(
      id,
      req.identity.username,
      selected,
      campaign,
    );
  }
  @Put(":id/draft") saveDraft(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: SubmissionDto,
  ) {
    return this.forms.saveDraft(id, req.identity.username, body);
  }
  @Post(":id/responses")
  async submit(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: SubmissionDto,
  ) {
    const result = await this.forms.submit(id, req.identity.username, body);
    await this.audit.record(req, "form.respond", `form:${id}`, "success");
    return result;
  }
  @Post(":id/activity") activity(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Body() body: ActivityDto,
  ) {
    return this.forms.activity(
      id,
      req.identity.username,
      body.event,
      body.campaign,
    );
  }
}
