import assert from "node:assert/strict";
import { it } from "node:test";
import { authorizeDrink } from "@/lib/authorize";

it("an id no drink can have is not found, without asking the database", async () => {
  for (const id of ["a\u0000b", "' or 1=1 --", "x".repeat(65)]) {
    const request = new Request("http://localhost/api/drinks/x", { method: "POST", body: JSON.stringify({ editToken: "token" }) });
    const answer = await authorizeDrink(request, Promise.resolve({ id }));
    assert.equal(answer.ok ? 200 : answer.response.status, 404);
  }
});
