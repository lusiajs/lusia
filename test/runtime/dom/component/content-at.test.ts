import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { sourceFile } from "../hot/versions.ts";
import { mountSource, removeMounted, removeSources, settled, textOf } from "../hot/mount-source.ts";

afterEach(removeMounted);
afterAll(removeSources);

beforeAll(async () => {
  await sourceFile(
    "PartCard",
    `<header><CONTENT id="header" /></header><main><CONTENT /></main><footer><CONTENT id="footer" /></footer>`,
  );
  await sourceFile(
    "PartWrap",
    `<script>import PartCard from "./PartCard.lusia";</script>
<PartCard><CONTENT_AT id="header"><b><CONTENT id="title" /></b></CONTENT_AT><CONTENT /></PartCard>`,
  );
});

const IMPORTS = `import PartCard from "./PartCard.lusia";
import PartWrap from "./PartWrap.lusia";`;

describe("CONTENT_AT", () => {
  test("goes to the CONTENT with its id, and the rest to the plain one", async () => {
    const { el } = await mountSource(
      `${IMPORTS}\nconst count = variable(0);`,
      `<PartCard><p>Body</p><CONTENT_AT id="header"><button onclick={() => count.value++}>{count}</button></CONTENT_AT></PartCard>`,
    );
    expect(textOf(el.querySelector("main")!)).toBe("Body");
    expect(textOf(el.querySelector("footer")!)).toBe("");
    el.querySelector("button")!.click();
    expect(textOf(el.querySelector("header")!)).toBe("1");
  });

  test("a component can pass a part on to another component", async () => {
    const { el } = await mountSource(
      IMPORTS,
      `<PartWrap><CONTENT_AT id="title">Hi</CONTENT_AT>Body</PartWrap>`,
    );
    expect(textOf(el.querySelector("header b")!)).toBe("Hi");
    expect(textOf(el.querySelector("main")!)).toBe("Body");
  });
});
