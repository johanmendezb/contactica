import { createMockCrm, isFailureMode } from './server.js';

const port = Number(process.env.MOCK_CRM_PORT ?? 4010);
const apiKey = process.env.CRM_API_KEY;
if (!apiKey) {
  console.error(JSON.stringify({ level: 'error', msg: 'CRM_API_KEY is required' }));
  process.exit(1);
}
const initial = process.env.MOCK_CRM_FAILURE_MODE;
const crm = createMockCrm({
  apiKey,
  mode: isFailureMode(initial) ? initial : 'none',
  slowMs: Number(process.env.MOCK_CRM_SLOW_MS ?? 8000),
});

crm.server.listen(port, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'mock-crm listening', port, mode: crm.getMode() }));
});

const stop = () => crm.server.close(() => process.exit(0));
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
