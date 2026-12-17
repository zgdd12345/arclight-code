import { ArrowLeftIcon, ChevronRightIcon, FolderIcon, GitBranchIcon } from "lucide-react";
import { T, useGT, useLocale } from "gt-react";
import { formatCount, formatPercent } from "@t3tools/shared/usageFormat";
import {
  isUsageModelUnspecified,
  summarizeProjectUsage,
  type ProjectUsage,
} from "@t3tools/shared/usageMerge";

import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { UsageProviderChart } from "./UsageProviderChart";
import { PROVIDER_PRESENTATION } from "./usageProviders";
import { sortModelsByTokens } from "./usageBreakdown";

type ChartWindow = Pick<
  Parameters<typeof UsageProviderChart>[0],
  "days" | "hours" | "resolution" | "timeZone" | "hour12" | "referenceTime"
>;

const REPOSITORY_PREFIX = "repository:";
const PROJECT_COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_auto_0.875rem] items-center gap-x-3 px-3 @sm/project-usage:px-4 @xl/project-usage:grid-cols-[minmax(0,1fr)_minmax(9rem,20%)_9.5rem_0.875rem] @xl/project-usage:gap-x-5";

function projectIdentity(project: ProjectUsage, unattributedLabel: string) {
  const repository = project.key?.startsWith(REPOSITORY_PREFIX)
    ? project.key.slice(REPOSITORY_PREFIX.length)
    : null;
  const repositoryName = repository?.split("/").at(-1);
  const savedTitle = project.title;
  const name =
    repository && (savedTitle === repository || savedTitle === project.key || savedTitle === null)
      ? repositoryName || repository
      : (savedTitle ?? unattributedLabel);
  const namespace =
    repository && repositoryName === name
      ? repository.slice(0, -(repositoryName.length + 1))
      : repository;
  return { name, namespace, repository };
}

function Share({ fraction }: { readonly fraction: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-primary/75"
          style={{ width: `${fraction * 100}%` }}
        />
      </span>
      <span className="w-14 shrink-0 text-end text-xs text-muted-foreground tabular-nums">
        {formatPercent(fraction)}
      </span>
    </span>
  );
}

export function UsageProjects({
  projects,
  selected,
  onSelect,
  chartWindow,
  periodLabel,
}: {
  readonly projects: readonly ProjectUsage[];
  readonly selected: ProjectUsage | null | undefined;
  readonly onSelect: (project: ProjectUsage | null) => void;
  readonly chartWindow: ChartWindow;
  readonly periodLabel: string;
}) {
  return (
    <section className="@container/project-usage text-foreground">
      {selected === undefined ? (
        <ProjectRanking projects={projects} onSelect={onSelect} periodLabel={periodLabel} />
      ) : (
        <ProjectDetail
          selected={selected}
          onBack={() => onSelect(null)}
          chartWindow={chartWindow}
          periodLabel={periodLabel}
        />
      )}
    </section>
  );
}

function ProjectRanking({
  projects,
  onSelect,
  periodLabel,
}: {
  readonly projects: readonly ProjectUsage[];
  readonly onSelect: (project: ProjectUsage) => void;
  readonly periodLabel: string;
}) {
  const gt = useGT();
  const locale = useLocale();
  const activeProjects = projects.filter((project) => project.buckets.length > 0);
  const rankedProjects = activeProjects.filter((project) => project.key !== null);
  const unattributed = activeProjects.find((project) => project.key === null);
  const assignedTokens = rankedProjects.reduce((sum, project) => sum + project.totalTokens, 0);
  const unattributedTokens = unattributed?.totalTokens ?? 0;
  const totalTokens = assignedTokens + unattributedTokens;
  const fraction = (tokens: number) => (totalTokens > 0 ? tokens / totalTokens : 0);
  const unattributedLabel = gt("Unattributed usage");

  return (
    <div className="space-y-6">
      <header className="grid overflow-hidden rounded-xl border border-border bg-card @2xl/project-usage:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)]">
        <div className="min-w-0 px-4 py-5 @sm/project-usage:px-6 @sm/project-usage:py-6">
          <h2 className="text-lg leading-tight font-semibold tracking-tight @sm/project-usage:text-xl">
            <T>Tokens by project</T>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{periodLabel}</p>
          <dl className="mt-5 flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">
              <T>Total tokens</T>
            </dt>
            <dd className="text-2xl leading-tight @sm/project-usage:text-3xl @xl/project-usage:text-4xl font-semibold tracking-tight tabular-nums">
              {formatCount(totalTokens, locale)}
            </dd>
          </dl>
        </div>
        {activeProjects.length > 0 ? (
          <div className="flex min-w-0 flex-col justify-center gap-3 border-t border-border bg-primary/[0.04] px-4 py-5 @sm/project-usage:px-6 @sm/project-usage:py-6 @2xl/project-usage:border-s @2xl/project-usage:border-t-0">
            <h3 className="text-xs font-medium text-foreground">
              <T>Usage attribution</T>
            </h3>
            <div aria-hidden className="flex h-2.5 overflow-hidden rounded-full bg-foreground/8">
              <span
                className="bg-primary"
                style={{ width: `${fraction(assignedTokens) * 100}%` }}
              />
              <span
                className="bg-muted-foreground/35"
                style={{ width: `${fraction(unattributedTokens) * 100}%` }}
              />
            </div>
            <div className="grid grid-cols-2 gap-x-3">
              <div className="min-w-0 py-1">
                <div className="flex items-baseline gap-1.5 text-xs text-muted-foreground">
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
                  <T>Assigned to projects</T>
                </div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                  <span className="text-lg leading-tight font-semibold">
                    {formatPercent(fraction(assignedTokens))}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatCount(assignedTokens, locale)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="-my-1 min-w-0 rounded-md px-2 py-2 text-start enabled:cursor-pointer enabled:hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring"
                disabled={unattributed === undefined}
                onClick={() => {
                  if (unattributed) onSelect(unattributed);
                }}
              >
                <span className="flex items-baseline gap-1.5 text-xs text-muted-foreground">
                  <span
                    aria-hidden
                    className="size-1.5 shrink-0 rounded-full bg-muted-foreground/65"
                  />
                  <span>{unattributedLabel}</span>
                  {unattributed ? (
                    <ChevronRightIcon
                      aria-hidden
                      className="size-3 shrink-0 self-center rtl:rotate-180"
                    />
                  ) : null}
                </span>
                <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                  <span className="text-lg leading-tight font-semibold">
                    {formatPercent(fraction(unattributedTokens))}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatCount(unattributedTokens, locale)}
                  </span>
                </span>
              </button>
            </div>
          </div>
        ) : null}
      </header>

      {rankedProjects.length === 0 ? (
        <p className="px-1 py-6 text-sm text-muted-foreground">
          {unattributed ? (
            <T>No usage was assigned to a project in this period.</T>
          ) : (
            <T>No project usage in this period.</T>
          )}
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div
            className={cn(
              PROJECT_COLUMNS,
              "border-b border-border bg-muted/60 py-2 text-xs font-medium text-muted-foreground",
            )}
          >
            <span>
              <T>Project</T>
            </span>
            <span className="hidden @xl/project-usage:block">
              <T>Share of total</T>
            </span>
            <span className="text-end">
              <T>Tokens</T>
            </span>
            <span aria-hidden />
          </div>
          <ul className="divide-y divide-border/70">
            {rankedProjects.map((project) => {
              const identity = projectIdentity(project, unattributedLabel);
              const Icon = identity.repository ? GitBranchIcon : FolderIcon;
              const share = fraction(project.totalTokens);
              return (
                <li key={project.key}>
                  <button
                    type="button"
                    className={cn(
                      PROJECT_COLUMNS,
                      "group w-full cursor-pointer py-2.5 text-start hover:bg-primary/[0.045] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring",
                    )}
                    onClick={() => onSelect(project)}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span className="hidden size-7 shrink-0 place-items-center rounded-md border border-border bg-background text-muted-foreground @sm/project-usage:grid">
                        <Icon aria-hidden className="size-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm leading-snug font-medium">
                          {identity.name}
                        </span>
                        {identity.namespace ? (
                          <span
                            className="mt-0.5 block truncate text-xs text-muted-foreground"
                            dir="ltr"
                          >
                            {identity.namespace}
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <span className="hidden @xl/project-usage:block">
                      <Share fraction={share} />
                    </span>
                    <span className="flex flex-col items-end text-end tabular-nums">
                      <span className="text-xs font-semibold @sm/project-usage:text-sm">
                        {formatCount(project.totalTokens, locale)}
                      </span>
                      <span className="text-xs text-muted-foreground @xl/project-usage:hidden">
                        {formatPercent(share)}
                      </span>
                    </span>
                    <ChevronRightIcon
                      aria-hidden
                      className="size-3.5 text-muted-foreground group-hover:text-foreground rtl:rotate-180"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProjectDetail({
  selected,
  onBack,
  chartWindow,
  periodLabel,
}: {
  readonly selected: ProjectUsage | null;
  readonly onBack: () => void;
  readonly chartWindow: ChartWindow;
  readonly periodLabel: string;
}) {
  const gt = useGT();
  const locale = useLocale();
  const usage = selected ? summarizeProjectUsage(selected) : null;
  const identity = selected ? projectIdentity(selected, gt("Unattributed usage")) : null;

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeftIcon aria-hidden className="rtl:rotate-180" />
        <T>All projects</T>
      </Button>
      {identity === null || usage === null ? (
        <p className="px-1 py-6 text-sm text-muted-foreground">
          <T>This project is unavailable in the selected environments.</T>
        </p>
      ) : (
        <>
          <header className="grid gap-4 rounded-xl border border-border bg-card p-4 @sm/project-usage:px-6 @sm/project-usage:py-5 @xl/project-usage:grid-cols-[minmax(0,1fr)_auto] @xl/project-usage:items-end">
            <div className="min-w-0">
              <p className="mb-1 text-xs text-muted-foreground">{periodLabel}</p>
              <h2 className="text-xl leading-tight font-semibold tracking-tight wrap-anywhere @sm/project-usage:text-2xl">
                {identity.name}
              </h2>
              {identity.repository ? (
                <p className="mt-1.5 text-xs wrap-anywhere text-muted-foreground" dir="ltr">
                  {identity.repository}
                </p>
              ) : null}
            </div>
            <dl className="space-y-1 @xl/project-usage:text-end">
              <dt className="text-xs text-muted-foreground">
                <T>Total tokens</T>
              </dt>
              <dd className="text-2xl leading-none font-semibold tracking-tight tabular-nums">
                {formatCount(usage.totalTokens, locale)}
              </dd>
            </dl>
          </header>
          {usage.records === 0 ? (
            <p className="px-1 py-6 text-sm text-muted-foreground">
              <T>No project usage in this period.</T>
            </p>
          ) : (
            <>
              <div className="space-y-4 rounded-xl border border-border bg-card p-4 @sm/project-usage:px-5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h3 className="text-sm font-semibold">
                    {chartWindow.resolution === "hour"
                      ? gt("Hourly processed tokens")
                      : gt("Daily processed tokens")}
                  </h3>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {usage.providers.map(({ provider }) => {
                      const { color, label } = PROVIDER_PRESENTATION[provider];
                      return (
                        <li key={provider} className="flex items-center gap-1.5">
                          <span
                            aria-hidden
                            className="size-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {label}
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <UsageProviderChart
                  {...chartWindow}
                  metric="tokens"
                  providers={usage.providers.map(({ provider }) => provider)}
                  daily={usage.daily}
                  hourly={usage.hourly}
                />
              </div>
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <h3 className="px-4 py-3 text-sm font-semibold">
                  <T>By model</T>
                </h3>
                <table className="w-full table-fixed text-sm">
                  <thead className="border-y border-border bg-muted/60 text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-2 text-start font-medium">
                        <T>Model</T>
                      </th>
                      <th
                        scope="col"
                        className="hidden w-48 px-3 py-2 text-start font-medium @xl/project-usage:table-cell"
                      >
                        <T>Share of total</T>
                      </th>
                      <th
                        scope="col"
                        className="w-32 px-4 py-2 text-end font-medium @sm/project-usage:w-40"
                      >
                        <T>Tokens</T>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {sortModelsByTokens(usage.models).map((model) => {
                      const provider = PROVIDER_PRESENTATION[model.provider];
                      return (
                        <tr key={`${model.provider}:${model.model}`}>
                          <th scope="row" className="px-4 py-2.5 text-start font-medium">
                            <span className="block wrap-anywhere">
                              {isUsageModelUnspecified(model)
                                ? gt("Model unspecified")
                                : model.model}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs font-normal text-muted-foreground">
                              <span
                                aria-hidden
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: provider.color }}
                              />
                              {provider.label}
                            </span>
                          </th>
                          <td className="hidden px-3 @xl/project-usage:table-cell">
                            <Share fraction={model.tokenShare} />
                          </td>
                          <td className="px-4 text-end text-xs font-semibold tabular-nums @sm/project-usage:text-sm">
                            {formatCount(model.totalTokens, locale)}
                            <span className="block text-xs font-normal text-muted-foreground @xl/project-usage:hidden">
                              {formatPercent(model.tokenShare)}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
