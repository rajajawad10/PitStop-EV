export type SessionDTO = {
  id: string;
  status: "PENDING" | "ACTIVE" | "PAUSED" | "FULL" | "CLOSED";
  isStopped: boolean;
  currentPct: number;
  initialPct: number;
  pctHistory: { pct: number; timestamp: string }[];
  pausedReason: string;
  startedAt: string | null;
  endedAt: string | null;
  updatedAt: string;
  createdAt: string;
  customer: {
    id: string;
    name: string;
    phone: string;
    carModel: string;
    plateNumber: string | null;
    tier: string;
    visitCount: number;
  };
  charger: {
    id: string;
    code: string;
    status: string;
    stationId: string;
    stationCode: string;
  };
  messages: {
    id: string;
    sender: "OPERATOR" | "CUSTOMER";
    type: string;
    text: string;
    createdAt: string;
  }[];
};
