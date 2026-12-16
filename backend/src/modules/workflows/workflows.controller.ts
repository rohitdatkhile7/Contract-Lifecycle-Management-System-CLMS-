import { Request, Response, NextFunction } from 'express';
import { workflowsService } from './workflows.service';
import { workflowEngineService } from './workflow-engine.service';
import { sendCreated, sendSuccess } from '../../utils/api-response';

export class WorkflowsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await workflowsService.list(req.auth!.organizationId);
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await workflowsService.getById(
        req.auth!.organizationId,
        req.params.id as string
      );
      return sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await workflowsService.create(
        req.auth!.organizationId,
        req.auth!.userId,
        req.body
      );
      return sendCreated(res, item, 'Workflow definition created');
    } catch (err) {
      next(err);
    }
  }

  async updateDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const item = await workflowsService.updateDraftVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId,
        req.body
      );
      return sendSuccess(res, item, { message: 'Workflow draft saved' });
    } catch (err) {
      next(err);
    }
  }

  async validateGraph(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await workflowsService.validateVersionGraph(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string
      );
      return sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }

  async publish(req: Request, res: Response, next: NextFunction) {
    try {
      const published = await workflowsService.publishVersion(
        req.auth!.organizationId,
        req.params.id as string,
        req.params.versionId as string,
        req.auth!.userId
      );
      return sendSuccess(res, published, { message: 'Workflow version published' });
    } catch (err) {
      next(err);
    }
  }

  async cloneToDraft(req: Request, res: Response, next: NextFunction) {
    try {
      const ver = await workflowsService.cloneToDraft(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId,
        req.body?.sourceVersionId
      );
      return sendCreated(res, ver, 'New workflow draft created');
    } catch (err) {
      next(err);
    }
  }

  async duplicate(req: Request, res: Response, next: NextFunction) {
    try {
      const copy = await workflowsService.duplicate(
        req.auth!.organizationId,
        req.params.id as string,
        req.auth!.userId
      );
      return sendCreated(res, copy, 'Workflow duplicated');
    } catch (err) {
      next(err);
    }
  }

  async setActive(req: Request, res: Response, next: NextFunction) {
    try {
      const wf = await workflowsService.setActive(
        req.auth!.organizationId,
        req.params.id as string,
        Boolean(req.body.isActive)
      );
      return sendSuccess(res, wf);
    } catch (err) {
      next(err);
    }
  }

  async listInstances(req: Request, res: Response, next: NextFunction) {
    try {
      const items = await workflowEngineService.listInstances(req.auth!.organizationId, {
        status: typeof req.query.status === 'string' ? (req.query.status as any) : undefined,
        contractId: typeof req.query.contractId === 'string' ? req.query.contractId : undefined,
      });
      return sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }

  async getInstance(req: Request, res: Response, next: NextFunction) {
    try {
      const inst = await workflowEngineService.getInstance(
        req.auth!.organizationId,
        req.params.instanceId as string
      );
      return sendSuccess(res, inst);
    } catch (err) {
      next(err);
    }
  }

  async startInstance(req: Request, res: Response, next: NextFunction) {
    try {
      const inst = await workflowEngineService.startInstance({
        organizationId: req.auth!.organizationId,
        workflowId: req.body.workflowId,
        contractId: req.body.contractId,
        requestId: req.body.requestId,
        actorId: req.auth!.userId,
        contextData: req.body.contextData,
      });
      return sendCreated(res, inst, 'Workflow instance started');
    } catch (err) {
      next(err);
    }
  }

  async retryInstance(req: Request, res: Response, next: NextFunction) {
    try {
      const inst = await workflowEngineService.retryInstance(
        req.auth!.organizationId,
        req.params.instanceId as string,
        req.auth!.userId
      );
      return sendSuccess(res, inst, { message: 'Workflow retried' });
    } catch (err) {
      next(err);
    }
  }

  async cancelInstance(req: Request, res: Response, next: NextFunction) {
    try {
      const inst = await workflowEngineService.cancelInstance(
        req.auth!.organizationId,
        req.params.instanceId as string,
        req.auth!.userId
      );
      return sendSuccess(res, inst, { message: 'Workflow cancelled' });
    } catch (err) {
      next(err);
    }
  }
}

export const workflowsController = new WorkflowsController();
