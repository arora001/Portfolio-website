import { createAmandaGraphic } from "./amanda";
import { createDinkUpGraphic } from "./dinkup";
import type { ProjectGraphicId, ProjectGraphicRenderer } from "./types";

export type { ProjectGraphicId, ProjectGraphicRenderer } from "./types";

export function createProjectGraphic(id: ProjectGraphicId | undefined, mobile: boolean): ProjectGraphicRenderer | null {
  switch (id) {
    case "amanda":
      return createAmandaGraphic(mobile);
    case "dinkup":
      return createDinkUpGraphic(mobile);
    default:
      return null;
  }
}
