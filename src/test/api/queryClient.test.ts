import { onlineManager } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { queryClient } from "@/api/queryClient";

afterEach(() => onlineManager.setOnline(true));

it("sin conexión, un cambio falla enseguida y no se envía solo al volver", async () => {
  onlineManager.setOnline(false);
  const enviar = vi.fn().mockRejectedValue(new Error("sin red"));
  const cambio = queryClient.getMutationCache().build(queryClient, { mutationFn: enviar });

  await expect(cambio.execute(undefined)).rejects.toThrow("sin red");
  onlineManager.setOnline(true);
  await queryClient.resumePausedMutations();

  expect(enviar).toHaveBeenCalledTimes(1);
});
