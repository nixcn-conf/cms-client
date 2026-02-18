export interface RawError {
  code: number;
  status: string;
  error_id: string;
  data: null;
}

export function isRawError(obj: any): obj is RawError {
  return (
    typeof obj === 'object'
    && obj !== null
    && 'code' in obj
    && 'status' in obj
    && 'error_id' in obj
  );
}
