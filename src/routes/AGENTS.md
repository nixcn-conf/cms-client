# ROUTES KNOWLEDGE BASE

## OVERVIEW
File-based routing via TanStack Router. The directory structure in `src/routes` maps to the application's URL hierarchy. Routes are automatically discovered and typed.

## PATTERNS
- **`__root.tsx`**: The master layout. It wraps the entire app in `QueryClientProvider`, `ThemeProvider`, and `Toaster`. It's the entry point for all routes.
- **Pathless Layouts**: Files prefixed with an underscore create layout wrappers without adding segments to the URL path. This keeps URLs clean while sharing UI.
- **`_workbenchLayout`**: The main application shell. It provides the `SidebarProvider`, `AppSidebar`, and `SiteHeader`. Most routes live under this layout to keep the UI consistent across the workbench. It also dynamically determines the page title based on the current path.
- **File Nesting**: A directory with the same name as a layout file (e.g., `_workbenchLayout/`) contains the child routes for that layout.

## DATA LOADING
- **Loaders vs Components**: This project prefers TanStack Query hooks within components over router loaders. This allows for more granular loading states and better integration with the query cache.
- **Suspense**: Use `Suspense` boundaries for data-fetching components like `NavUserContainer`. This handles loading states within the layout without blocking the whole page.
- **Error Boundaries**: Use the `errorComponent` property in route definitions to catch and display errors gracefully.

## GOTCHAS
- **Basepath**: The app is hosted under `/app/`. All links and routing logic must respect this prefix. The router is configured with this basepath in `src/lib/router.ts`.
- **Route Generation**: Run `pnpm dev` to update the route tree in `routeTree.gen.ts`. Don't edit that file manually.
- **Link Component**: Use the `Link` component from `@tanstack/react-router` for internal navigation. This keeps the SPA state intact and provides type-safe links.
- **Trailing Slashes**: Be consistent with trailing slashes in route definitions to avoid unexpected redirects or 404s.
- **Route Definitions**: Use `createFileRoute('/path')` for standard routes and `createRootRoute()` for the root layout.
