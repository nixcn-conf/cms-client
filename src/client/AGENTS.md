# API CLIENT KNOWLEDGE BASE

## OVERVIEW
This directory contains the auto-generated API client. It uses `@hey-api/openapi-ts` to transform the backend OpenAPI schema into type-safe TypeScript SDKs and TanStack Query hooks. This ensures frontend-backend alignment without manual interface maintenance.

## STRUCTURE
- **`@tanstack/`**: Contains React Query hooks (`useQuery`, `useMutation`), query keys, and infinite query options. Use these for most data fetching.
- **`core/`**: Houses the internal request engine, interceptors, and base configuration.
- **`sdk.gen.ts`**: The primary SDK entry point. Contains raw async functions for every API endpoint.
- **`types.gen.ts`**: All TypeScript interfaces, enums, and types derived from the schema.
- **`zod.gen.ts`**: Zod schemas for every API model. Useful for TanStack Form validation.
- **`client.gen.ts`**: The generated client instance configuration.
- **`index.ts`**: The main entry point that exports the SDK and types.

## INTEGRATION
- **Data Fetching**: Prefer the hooks in `@tanstack/` over direct SDK calls to benefit from caching and loading states.
- **Form Validation**: Import Zod schemas from `zod.gen.ts` to keep frontend validation in sync with backend constraints.
- **Error Handling**: Use the `ApiError` type from `core/` to handle specific backend error responses in catch blocks.

## WORKFLOW
Regenerate the client whenever the backend schema changes:
1. Ensure you are connected to the internal network (VPN).
2. Execute `pnpm gen` from the project root.
3. Review the diff to ensure no breaking changes were introduced.

The generator pulls the latest schema from `http://10.0.0.10:8000/swagger/doc.json`. Access to this IP is mandatory for successful regeneration.

## WARNINGS
- **DO NOT EDIT MANUALLY**: This directory is a "black box" for manual edits. Any changes will be overwritten during the next generation cycle.
- **Schema Sync**: If you encounter type errors in components, the client is likely out of sync with the backend. Run `pnpm gen` first.
- **Network Dependency**: Regeneration will fail if the internal API documentation server is offline or unreachable.
