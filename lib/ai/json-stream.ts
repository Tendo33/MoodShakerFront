/**
 * Reads one JSON object as it is written and reports every value the moment it
 * closes, with its path (`["cn", "ingredients", 0]`). It feeds the live ticket
 * and nothing else: the finished text is still parsed and validated whole, so on
 * anything malformed this reader goes quiet rather than guessing.
 */
export type JsonPath = readonly (string | number)[];

interface Container {
  value: Record<string, unknown> | unknown[];
  /** The key being filled in an object. */
  key: string | null;
}

export function createJsonReader(onValue: (path: JsonPath, value: unknown) => void): (chunk: string) => void {
  const stack: Container[] = [];
  let state: "before" | "reading" | "stopped" = "before";
  /** Raw text of the string or bare literal being read; null between tokens. */
  let token: string | null = null;
  let inString = false;
  let escaped = false;

  const place = (value: unknown) => {
    const parent = stack.at(-1);
    if (!parent) {
      state = "stopped";
      return;
    }
    if (Array.isArray(parent.value)) {
      parent.value.push(value);
    } else {
      if (parent.key === null) throw new SyntaxError("value without a key");
      parent.value[parent.key] = value;
    }
    onValue(
      stack.map(({ value: container, key }) => (Array.isArray(container) ? container.length - 1 : (key as string))),
      value,
    );
    parent.key = null;
  };

  const closeToken = () => {
    if (token === null) return;
    const value: unknown = JSON.parse(token);
    token = null;
    const parent = stack.at(-1);
    if (typeof value === "string" && parent && !Array.isArray(parent.value) && parent.key === null) parent.key = value;
    else place(value);
  };

  const open = (value: Container["value"]) => {
    const parent = stack.at(-1);
    // Reserve the slot, so a child's path carries the index its parent will have.
    if (parent && Array.isArray(parent.value)) parent.value.push(undefined);
    stack.push({ value, key: null });
  };

  const close = () => {
    const finished = stack.pop();
    if (!finished) throw new SyntaxError("unbalanced bracket");
    const parent = stack.at(-1);
    if (parent && Array.isArray(parent.value)) parent.value.pop();
    place(finished.value);
  };

  const step = (char: string) => {
    if (state === "before") {
      // Leading prose or a code fence is not the recipe.
      if (char === "{") {
        state = "reading";
        open({});
      }
      return;
    }
    if (inString) {
      token += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') {
        inString = false;
        closeToken();
      }
      return;
    }
    if (char === '"') {
      if (token !== null) throw new SyntaxError("unexpected string");
      token = char;
      inString = true;
    } else if (char === "{" || char === "[") {
      open(char === "{" ? {} : []);
    } else if (char === "}" || char === "]") {
      closeToken();
      close();
    } else if (char === "," || /\s/.test(char)) {
      closeToken();
    } else if (char !== ":") {
      token = (token ?? "") + char;
    }
  };

  return (chunk) => {
    if (state === "stopped") return;
    try {
      for (const char of chunk) {
        step(char);
        // `step` moves the state on; TypeScript cannot see that from here.
        if ((state as string) === "stopped") return;
      }
    } catch {
      state = "stopped";
    }
  };
}
