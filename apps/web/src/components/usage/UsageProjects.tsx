import { ArrowLeftIcon, ChevronRightIcon, FolderIcon } from "lucide-react";
import { T, useGT, useLocale, Var } from "gt-react";
import { formatCount } from "@t3tools/shared/usageFormat";
import {
  isUsageModelUnspecified,
  summarizeProjectUsage,
  type ProjectUsage,
} from "@t3tools/shared/usageMerge";

import { Button } from "../ui/button";
import { UsageProviderChart } from "./UsageProviderChart";
import { PROVIDER_PRESENTATION } from "./usageProviders";
import { sortModelsByTokens } from "./usageBreakdown";

export function UsageProjects({
  projects,
  selected,
  onSelect,
  chartWindow,
}: {
  readonly projects: readonly ProjectUsage[];
  readonly selected: ProjectUsage | null | undefined;
  readonly onSelect: (project: ProjectUsage | null) => void;
  readonly chartWindow: Pick<
    Parameters<typeof UsageProviderChart>[0],
    "days" | "hours" | "resolution" | "timeZone" | "hour12" | "referenceTime"
  >;
}) {
  const gt = useGT();
  const locale = useLocale();
  const title = (project: ProjectUsage) => project.title ?? gt("Unattributed usage");

  if (selected === undefined) {
    const ranked = projects.filter((project) => project.buckets.length > 0);
    const peak = ranked[0]?.totalTokens ?? 0;
    return (
      <section className="space-y-3">
        <h2 className="font-medium">
          <T>Tokens by project</T>
        </h2>
        {ranked.length === 0 ? (
          <p className="py-8 text-sm text-muted-foreground">
            <T>No project usage in this period.</T>
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {ranked.map((project) => (
              <li key={project.key ?? "unattributed"}>
                <button
                  type="button"
                  className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 px-4 py-3 text-start hover:bg-muted/50 focus-visible:outline-ring focus-visible:-outline-offset-2"
                  onClick={() => onSelect(project)}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <FolderIcon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="break-words text-sm font-medium">{title(project)}</span>
                      <span
                        aria-hidden
                        className="h-1 w-full max-w-48 overflow-hidden rounded-full bg-muted"
                      >
                        <span
                          className="block h-full rounded-full bg-primary/65"
                          style={{ width: `${peak > 0 ? (project.totalTokens / peak) * 100 : 0}%` }}
                        />
                      </span>
                    </span>
                  </span>
                  <span className="text-sm tabular-nums">
                    <T>
                      <Var>{formatCount(project.totalTokens, locale)}</Var> tokens
                    </T>
                  </span>
                  <ChevronRightIcon
                    aria-hidden
                    className="size-4 text-muted-foreground rtl:rotate-180"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const usage = selected === null ? null : summarizeProjectUsage(selected);
  return (
    <section className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => onSelect(null)}>
        <ArrowLeftIcon aria-hidden className="rtl:rotate-180" />
        <T>All projects</T>
      </Button>
      {selected === null || usage === null ? (
        <p className="py-8 text-sm text-muted-foreground">
          <T>This project is unavailable in the selected environments.</T>
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4">
            <h2 className="min-w-0 break-words text-lg font-medium">{title(selected)}</h2>
            <span className="text-lg font-semibold tabular-nums">
              <T>
                <Var>{formatCount(usage.totalTokens, locale)}</Var> tokens
              </T>
            </span>
          </div>
          {usage.records === 0 ? (
            <p className="py-8 text-sm text-muted-foreground">
              <T>No project usage in this period.</T>
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                  <h3 className="text-sm font-medium">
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
                  providers={usage.providers.map((provider) => provider.provider)}
                  daily={usage.daily}
                  hourly={usage.hourly}
                />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-medium">
                  <T>By model</T>
                </h3>
                <table className="w-full table-fixed text-sm">
                  <thead className="border-b text-start text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-2 text-start font-normal">
                        <T>Model</T>
                      </th>
                      <th scope="col" className="w-32 py-2 text-end font-normal">
                        <T>Tokens</T>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {sortModelsByTokens(usage.models).map((model) => (
                      <tr key={`${model.provider}:${model.model}`}>
                        <th scope="row" className="py-2.5 pe-3 text-start font-medium">
                          <span className="block break-words">
                            {isUsageModelUnspecified(model) ? gt("Model unspecified") : model.model}
                          </span>
                          <span className="block text-xs font-normal text-muted-foreground">
                            {PROVIDER_PRESENTATION[model.provider].label}
                          </span>
                        </th>
                        <td className="text-end tabular-nums">
                          {formatCount(model.totalTokens, locale)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
