import { Router } from 'express';
import { AddClassHandler } from 'src/handlers/class/add-class-handler';
import { GetClassesBySubjectHandler } from 'src/handlers/class/get-classes-by-subject-handler';
import { GetClassHandler } from 'src/handlers/class/get-class-handler';
import { UpdateClassHandler } from 'src/handlers/class/update-class-handler';
import { DeleteClassHandler } from 'src/handlers/class/delete-class-handler';
import { requireClassOwnership, requireSubjectOwnership } from 'src/middlewares/ownership';

const classRouter = Router();

classRouter.post('/add', requireSubjectOwnership('subjectId', 'body'), AddClassHandler);
classRouter.get('/by-subject/:subjectId', requireSubjectOwnership(), GetClassesBySubjectHandler);
classRouter.get('/:classId', requireClassOwnership(), GetClassHandler);
classRouter.put('/:classId', requireClassOwnership(), UpdateClassHandler);
classRouter.delete('/:classId', requireClassOwnership(), DeleteClassHandler);

export default classRouter;
