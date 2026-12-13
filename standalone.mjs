import { readFileSync, writeFileSync } from "node:fs";
const read = (p) => readFileSync("dist/" + p, "utf8");
const html = read("index.html")
  .replace(
    /<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/,
    (_, file) => "<style>" + read(file) + "</style>",
  )
  .replace(
    /<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/,
    (_, file) =>
      '<script type="module">' +
      read(file)
        .replace(
          /art\/[a-zA-Z_]+\.(jpg|glb)/g,
          (path) =>
            (path.endsWith("glb")
              ? "data:model/gltf-binary;base64,"
              : "data:image/jpeg;base64,") +
            readFileSync("dist/" + path).toString("base64"),
        )
        .replaceAll("</script", "<\\/script") +
      "</script>",
  );
writeFileSync("潮汐速遞.html", html);
