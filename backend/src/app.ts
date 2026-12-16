import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { swaggerSpec } from './config/swagger';
import { apiRateLimiter } from './middleware/rate-limit.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

import healthRoutes from './modules/health/health.routes';
import authRoutes from './modules/auth/auth.routes';
import organizationsRoutes from './modules/organizations/organizations.routes';
import departmentsRoutes from './modules/departments/departments.routes';
import rolesRoutes from './modules/roles/roles.routes';
import usersRoutes from './modules/users/users.routes';
import counterpartiesRoutes from './modules/counterparties/counterparties.routes';
import {
  contractTypesRouter,
  customFieldsRouter,
} from './modules/contract-types/contract-types.routes';
import contractsRoutes from './modules/contracts/contracts.routes';
import {
  contractDocumentsRouter,
  documentsRouter,
} from './modules/documents/documents.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import notificationsRoutes from './modules/notifications/notifications.routes';
import auditLogsRoutes from './modules/audit-logs/audit-logs.routes';

// Phase 2 Modules
import formsRoutes from './modules/forms/forms.routes';
import requestsRoutes from './modules/requests/requests.routes';
import templatesRoutes from './modules/templates/templates.routes';
import clausesRoutes from './modules/clauses/clauses.routes';
import draftingRoutes from './modules/drafting/drafting.routes';
import workflowsRoutes from './modules/workflows/workflows.routes';
import tasksRoutes from './modules/tasks/tasks.routes';
import { registerRequestWorkflowStarter } from './modules/requests/requests.service';
import { workflowEngineService } from './modules/workflows/workflow-engine.service';

registerRequestWorkflowStarter(async (params) => {
  await workflowEngineService.startInstance({
    organizationId: params.organizationId,
    workflowId: params.workflowId,
    contractId: params.contractId,
    requestId: params.requestId,
    actorId: params.actorId,
    contextData: params.contextData,
    idempotencyKey: `req_submit:${params.requestId}`,
  });
});

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/$/, '');
        if (
          env.corsOriginList.includes(normalized) ||
          (env.corsOriginRegex && env.corsOriginRegex.test(normalized))
        ) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
      },
      credentials: true,
      exposedHeaders: ['Content-Disposition'],
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(apiRateLimiter);

  // Swagger / OpenAPI Docs
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  // Versioned REST API
  const api = express.Router();
  api.use('/health', healthRoutes);
  api.use('/auth', authRoutes);
  api.use('/organizations', organizationsRoutes);
  api.use('/departments', departmentsRoutes);
  api.use('/roles', rolesRoutes);
  api.use('/users', usersRoutes);
  api.use('/counterparties', counterpartiesRoutes);
  api.use('/contract-types', contractTypesRouter);
  api.use('/contract-custom-fields', customFieldsRouter);
  api.use('/contracts', contractsRoutes);
  api.use('/contracts/:contractId/documents', contractDocumentsRouter);
  api.use('/documents', documentsRouter);
  api.use('/dashboard', dashboardRoutes);
  api.use('/notifications', notificationsRoutes);
  api.use('/audit-logs', auditLogsRoutes);

  // Phase 2 API Routes
  api.use('/forms', formsRoutes);
  api.use('/requests', requestsRoutes);
  api.use('/templates', templatesRoutes);
  api.use('/clauses', clausesRoutes);
  api.use('/drafts', draftingRoutes);
  api.use('/workflows', workflowsRoutes);
  api.use('/tasks', tasksRoutes);

  app.use(env.API_PREFIX, api);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
