import { RequestMethod } from '@nestjs/common';

export const DOCS_PATH = 'api/docs';

export const UNPREFIXED_ROUTES = [{ path: DOCS_PATH, method: RequestMethod.GET }];
