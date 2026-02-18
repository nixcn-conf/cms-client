import { createStore } from 'zustand';
import { devtools } from 'zustand/middleware';

interface KycState {
  isDialogOpen: boolean;
  eventIdToJoin: string;
  kycId: string | null;
  stage: 'prompt' | 'methodSelection' | 'pending' | 'success' | 'failed';

  setIsDialogOpen: (open: boolean) => void;
  setStage: (stage: KycState['stage']) => void;
  setKycId: (kycId: string) => void;
}

export function createKycStore(eventIdToJoin: string) {
  const initialState = {
    isDialogOpen: false,
    eventIdToJoin,
    kycId: null,
    stage: 'prompt' as const,
  };
  return createStore<KycState>()(devtools(set => ({
    ...initialState,
    setIsDialogOpen: (open: boolean) => set(() =>
      open
        ? { ...initialState, isDialogOpen: true }
        : { ...initialState, isDialogOpen: false },
    ),
    setStage: (stage: KycState['stage']) => set(() => ({ stage })),
    setKycId: (kycId: string) => set(() => ({ kycId })),
  })));
}

export type KycStore = ReturnType<typeof createKycStore>;
