import { expect, it } from "vitest";
import { videoInsertable } from "./video-enlace";

it("reconoce los enlaces que da YouTube", () => {
  const esperado = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0";
  for (const e of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3s", "https://youtu.be/dQw4w9WgXcQ?si=abc", "https://m.youtube.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/embed/dQw4w9WgXcQ"])
    expect(videoInsertable(e)).toBe(esperado);
});

it("reconoce Vimeo y conserva la clave de los ocultos", () => {
  expect(videoInsertable("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871?dnt=1");
  expect(videoInsertable("https://vimeo.com/76979871/a1b2c3")).toBe("https://player.vimeo.com/video/76979871?dnt=1&h=a1b2c3");
  expect(videoInsertable("https://player.vimeo.com/video/76979871?h=a1b2c3")).toBe("https://player.vimeo.com/video/76979871?dnt=1&h=a1b2c3");
});

it("lo demás queda como archivo común", () => {
  for (const e of [null, "", "no es un enlace", "https://sitio.com/clase-1.mp4", "https://youtube.com.sitio.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/@canal", 'https://youtu.be/"><script>'])
    expect(videoInsertable(e)).toBeNull();
});
