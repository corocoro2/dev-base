/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

export default getViteConfig({
  test: {
    include: ["test/unit/**/*.test.ts"],
    // 既定では CSS が空文字に置き換わるため、カタログの style.css（?raw）だけは本物を読む
    css: { include: [/catalog\/categories\/.+\/style\.css/] },
  },
});
