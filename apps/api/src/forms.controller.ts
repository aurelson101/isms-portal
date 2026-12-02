import {
  Body,
  Controller,
  Get,
  Param,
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
class FormDto {
  @Allow() revision?: unknown;
  @Allow() source?: unknown;
  @Allow() languages?: unknown;
  @Allow() content?: unknown;
  @Allow() translations?: unknown;
  @Allow() recipients?: unknown;
}
class RevisionDto {
  @IsInt() @Min(1) revision!: number;
}
class SubmissionDto {
  @Allow() locale?: unknown;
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
  @Get("recipients") directoryUsers(@Query("q") q = "") {
    return this.directory.searchUsers(q);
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
  @Get(":id/results") results(@Param("id") id: string) {
    return this.forms.results(id);
  }
}

@Controller("forms")
export class FormsParticipantController {
  constructor(
    private readonly forms: FormsService,
    private readonly audit: AuditService,
  ) {}
  @Get(":id") get(
    @Req() req: IsmsRequest,
    @Param("id") id: string,
    @Query("locale") selected?: string,
  ) {
    return this.forms.participant(id, req.identity.username, selected);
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
}
