export type OutboxKind = 'discovery' | 'clue' | 'task' | 'skip';

export type OutboxStatus = 'pending' | 'uploading' | 'acked' | 'rejected';

export type OutboxEntry = {
  clientSubmissionId: string;
  kind: OutboxKind;
  status: OutboxStatus;
  checkpointId: string;
  taskId?: string;
  capturedAt: string;
  clientLat: number;
  clientLng: number;
  answerText?: string;
  selectedOptionIds?: string[];
  clueIndex?: number;
  placeName?: string;
  photoUri?: string;
  photoMimeType?: string;
  matches?: { id: string; right: string }[];
  verificationStatus?: string;
  rejectionReason?: string;
};
