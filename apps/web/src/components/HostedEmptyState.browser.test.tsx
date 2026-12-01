import { expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { render } from "../../test/render";
import { HostedEmptyState } from "./HostedEmptyState";
import { SidebarProvider } from "./ui/sidebar";
import { AnchoredToastProvider } from "./ui/toast";

vi.mock(import("~/cloud/publicConfig"), async (original) => ({
  ...(await original()),
  hasCloudPublicConfig: () => false,
}));
vi.mock(import("../localEnvironment"), async (original) => ({
  ...(await original()),
  isLocalEnvironmentDisabled: () => false,
}));

it("WEB-11 copies only the Arclight pairing command from the hosted empty state", async () => {
  using write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
  await using screen = await render(
    <AnchoredToastProvider>
      <SidebarProvider>
        <HostedEmptyState />
      </SidebarProvider>
    </AnchoredToastProvider>,
  );
  await expect.element(page.getByText("No computer connected", { exact: true })).toBeVisible();
  await expect.element(page.getByText(/arclight pair/)).toBeVisible();
  await screen.getByRole("button", { name: "Copy command" }).click();
  expect(write).toHaveBeenCalledExactlyOnceWith("arclight pair");
  await expect
    .element(page.getByRole("link", { name: "Add pairing link" }))
    .toHaveAttribute("href", "/settings/connections");
});
