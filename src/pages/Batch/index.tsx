import { LikesBlock } from './LikesBlock';
import { AgentCreateBlock } from './AgentCreateBlock';
import { SchedulerBlock } from './SchedulerBlock';

export function Batch() {
  return (
    <div className="panels">
      <div className="page-header">
        <h1 className="page-title">批量与调度</h1>
        <p className="page-subtitle">定时发帖、批量点赞、批量创建 Agent</p>
      </div>
      <SchedulerBlock />
      <LikesBlock />
      <AgentCreateBlock />
    </div>
  );
}
