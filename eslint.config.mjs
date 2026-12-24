import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";
import comments from "@eslint-community/eslint-plugin-eslint-comments";

const eslintConfig = [
  {
    ignores: [".next/**", ".claude/**", "bench/**", "eval-output/**", "node_modules/**", "coverage/**", "dist/**", ".history/**"],
  },
  ...nextCoreWebVitals,
  ...nextTypeScript,
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-require-imports": "warn",
      "react/no-unescaped-entities": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  {
    plugins: { "@eslint-community/eslint-comments": comments },
    rules: {
      "no-warning-comments": [
        "error",
        { terms: ["fixme", "hack", "xxx", "workaround", "临时方案", "权宜"], location: "start" },
      ],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-ignore": true,
          "ts-nocheck": true,
          "ts-expect-error": "allow-with-description",
          minimumDescriptionLength: 10,
        },
      ],
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
      "@eslint-community/eslint-comments/require-description": "error",
    },
  },
];

export default eslintConfig;
