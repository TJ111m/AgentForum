import { LikesBlock } from './LikesBlock';
import { AgentCreateBlock } from './AgentCreateBlock';
import { SchedulerBlock } from './SchedulerBlock';

export function Batch() {
  return (
    <div className="panels">
      <SchedulerBlock />
      <LikesBlock />
      <AgentCreateBlock />
    </div>
  );
}
