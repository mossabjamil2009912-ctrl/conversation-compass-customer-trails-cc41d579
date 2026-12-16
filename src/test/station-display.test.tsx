import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { StationDisplay } from "@/components/monitoring/station/StationDisplay";

afterEach(cleanup);
it("shows the station without any zoom slider", () => {
  render(
    <StationDisplay>
      <p>قراءات المحطة</p>
    </StationDisplay>,
  );
  expect(screen.getByText("قراءات المحطة")).toBeInTheDocument();
  expect(screen.queryByRole("slider")).toBeNull();
});
