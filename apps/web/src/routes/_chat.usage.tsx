import { createFileRoute } from "@tanstack/react-router";

import { UsagePage, type UsageSearch } from "../components/usage/UsagePage";

export const Route = createFileRoute("/_chat/usage")({
  validateSearch: (raw: Record<string, unknown>): UsageSearch =>
    raw.view === "projects"
      ? {
          view: "projects",
          ...(typeof raw.project === "string" ? { project: raw.project } : {}),
          ...(typeof raw.projectRef === "string" ? { projectRef: raw.projectRef } : {}),
        }
      : {},
  component: UsageRoute,
});

function UsageRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <UsagePage
      search={search}
      onSearchChange={(next) => void navigate({ search: next, replace: true })}
    />
  );
}
