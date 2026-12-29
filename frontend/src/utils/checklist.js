export const CHECKBOX_PATTERN = /^(\s*[-*] \[)([ xX])(\]\s?)(.*)$/;

function checkboxLines(content) {
  let inCode = false;
  return content.split("\n").map((line) => {
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      return null;
    }
    return inCode ? null : line.match(CHECKBOX_PATTERN);
  });
}

export function checklistProgress(content = "") {
  const boxes = checkboxLines(content).filter(Boolean);
  return { total: boxes.length, done: boxes.filter((box) => box[2] !== " ").length };
}

export function toggleChecklistLine(content, lineIndex) {
  const lines = content.split("\n");
  lines[lineIndex] = lines[lineIndex].replace(
    CHECKBOX_PATTERN,
    (_, open, mark, close, text) => `${open}${mark === " " ? "x" : " "}${close}${text}`
  );
  return lines.join("\n");
}
