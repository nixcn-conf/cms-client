export type KycSubmission = {
  method: 'cnrid';
  cnrid: string;
  name: string;
} | {
  method: 'passport';
  passportId: string;
};
