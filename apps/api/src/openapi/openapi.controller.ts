import { Controller, Get, Inject } from '@nestjs/common';
import { Policy } from '../common/policy.js';
import { RouteRegistry } from '../modules/http/routes.js';
import { openApiDocument } from './openapi.document.js';
import { DOCS_PATH } from './openapi.routes.js';

@Controller()
export class OpenApiController {
  constructor(@Inject(RouteRegistry) private readonly registry: RouteRegistry) {}

  @Get(DOCS_PATH)
  @Policy.public()
  document(): ReturnType<typeof openApiDocument> {
    return openApiDocument(this.registry.routes());
  }
}
