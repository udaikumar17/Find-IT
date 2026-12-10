import { deleteAllRows, findManyRows, insertRow } from './repository.js';

const TABLE = 'agent_logs';

function mapAgentLog(row) {
  if (!row) return null;
  return {
    id: row.id,
    _id: row.id,
    workflowId: row.workflow_id,
    stage: row.stage,
    agentName: row.agent_name,
    task: row.task,
    inputReference: row.input_reference,
    output: row.output,
    status: row.status,
    isSimulatedAI: row.is_simulated_ai,
    executionTime: row.execution_time,
    createdAt: row.created_at,
  };
}

export const AgentLog = {
  async create(data) {
    const row = await insertRow(TABLE, {
      workflow_id: data.workflowId || '',
      stage: data.stage || '',
      agent_name: data.agentName,
      task: data.task,
      input_reference: data.inputReference || {},
      output: data.output || {},
      status: data.status || 'completed',
      is_simulated_ai: Boolean(data.isSimulatedAI),
      execution_time: data.executionTime || 0,
    });
    return mapAgentLog(row);
  },

  async findMany({ agentName, limit = 100 } = {}) {
    const eq = agentName ? { agent_name: agentName } : undefined;
    const rows = await findManyRows(TABLE, {
      eq,
      orderBy: 'created_at',
      ascending: false,
      limit,
    });
    return rows.map(mapAgentLog);
  },

  async clearAll() {
    return deleteAllRows(TABLE);
  },
};
