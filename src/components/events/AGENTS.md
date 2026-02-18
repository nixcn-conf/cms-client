# EVENTS & KYC SYSTEM

## OVERVIEW
This module uses a Container-View architecture to manage event participation. `EventGridContainer` acts as the primary orchestrator, handling data fetching and determining the appropriate interaction flow based on event requirements. This separation ensures that the presentation layer remains decoupled from the complex business logic of KYC and event joining.

## STRUCTURE
- `event-grid/`: Core listing components (Container/View/Skeleton).
- `kyc/`: Isolated KYC state machine and multi-stage dialog views.
- `event-join.dialog.container.tsx`: Standard participation flow for non-KYC events.
- `nickname-needed.dialog.container.tsx`: Interstitial for profile completion.
- `joined-events.containers.tsx`: Specialized views for events the user has already entered.
- `types.ts`: Shared domain types and mappers for event data.

## KEY CONCEPTS
### Branching Logic
`EventGridContainer` dynamically selects the interaction container based on `eventInfo.requireKyc`. This ensures the UI remains responsive to backend configuration without bloating the view components.
- `requireKyc: true` -> `KycDialogContainer`
- `requireKyc: false` -> `EventJoinDialogContainer`

### KYC State Machine
The KYC flow is managed via a per-instance Zustand store (`createKycStore`). It handles transitions between stages: `prompt`, `methodSelection`, `pending`, `success`, and `failed`. This isolation prevents KYC state from leaking into the global application state and allows for independent testing of the flow.

### Dynamic Dialogs
Dialogs are triggered via `DialogTrigger`, but their internal content is controlled by the container's state. This allows for complex, multi-step interactions within a single modal context, reducing the need for multiple separate dialog components.

## GOTCHAS
- **Cache Invalidation**: The `useEvents` query must be invalidated after successful KYC or event joining to update the "Joined" status in the grid.
- **Store Lifecycle**: The KYC store is created per event instance. It must reset correctly when the dialog closes to avoid stale state on subsequent opens.
- **Zustand Devtools**: Use the devtools middleware to debug state transitions during the KYC flow.
- **Type Safety**: Ensure `toEventInfo` mapper in `types.ts` is updated when the OpenAPI schema changes to prevent runtime errors in the grid.
