import type { Commands, Pages, Views } from './kit';
import { CheckInBike } from './slices/CheckInBike';
import { check } from './pages/check';
import { Workbench } from './slices/Workbench';
import { ReportExtraCost } from './slices/ReportExtraCost';
import { extra } from './pages/extra';
import { PriceQuestion } from './slices/PriceQuestion';
import { AcceptExtraCost } from './slices/AcceptExtraCost';
import { question } from './pages/question';
import { FinishRepair } from './slices/FinishRepair';
import { finish } from './pages/finish';
import { RepairStatus } from './slices/RepairStatus';
import { ready } from './pages/ready';
export { consistency } from './events';
export const commands: Commands = { CheckInBike, ReportExtraCost, AcceptExtraCost, FinishRepair };
export const views: Views = { Workbench, PriceQuestion, RepairStatus };
export const pages: Pages = {
  Owner: check,
  'Mechanic/ReportExtraCost': extra,
  'Customer/AcceptExtraCost': question,
  'Mechanic/FinishRepair': finish,
  'Customer/RepairStatus': ready,
};
