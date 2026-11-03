// ---- Event bus sederhana: Pixi → React ----

type Handler = (agentId: string) => void;

const agentClickedHandlers = new Set<Handler>();

export function onAgentClicked(h: Handler) {
  agentClickedHandlers.add(h);
  return () => {
    agentClickedHandlers.delete(h);
  };
}

export function emitAgentClicked(agentId: string) {
  for (const h of agentClickedHandlers) h(agentId);
}
