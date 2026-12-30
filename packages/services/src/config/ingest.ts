import { copyJson, isPlainObject } from './jsonPath';

type Json = unknown;

type ShownWhen = { field: string; option: string };

/**
 * A field nested under an option (`options[].children`) is lifted out and put right after its parent, so every field
 * is found by one path (`screen.section.key`). The link is kept on the child as `shownWhen`: the parent's key and the
 * option that reveals it. A child under two options of one parent is one field with two links. `shownWhen` is only
 * ever written here: one a sender wrote is dropped.
 */
function liftChildren(fields: readonly Json[]): Json[] {
  const lifted: Json[] = [];
  for (const field of fields) {
    if (!isPlainObject(field)) {
      lifted.push(field);
      continue;
    }
    const parent: Record<string, Json> = { ...field };
    const children: Json[] = [];
    const links = new Map<string, ShownWhen[]>();
    if (Array.isArray(field.options)) {
      parent.options = field.options.map((option) => {
        if (!isPlainObject(option) || !Array.isArray(option.children)) return option;
        for (const child of option.children) {
          if (!isPlainObject(child) || typeof child.key !== 'string') continue;
          const known = links.get(child.key);
          const link = { field: String(field.key), option: String(option.value) };
          if (known) known.push(link);
          else {
            links.set(child.key, [link]);
            children.push(child);
          }
        }
        const rest = { ...option };
        delete rest.children;
        return rest;
      });
    }
    lifted.push(parent);
    for (const child of liftChildren(children)) {
      const own = isPlainObject(child) && typeof child.key === 'string' ? links.get(child.key) : undefined;
      lifted.push(own ? { ...(child as Record<string, Json>), shownWhen: own } : child);
    }
  }
  return lifted;
}

/** Removes a sender's own `shownWhen`, at any depth, before the links are written. */
function withoutSentLinks(fields: readonly Json[]): Json[] {
  return fields.map((field) => {
    if (!isPlainObject(field)) return field;
    const rest: Record<string, Json> = { ...field };
    delete rest.shownWhen;
    if (Array.isArray(rest.options)) {
      rest.options = rest.options.map((option) =>
        isPlainObject(option) && Array.isArray(option.children) ? { ...option, children: withoutSentLinks(option.children) } : option,
      );
    }
    return rest;
  });
}

const liftFields = (fields: readonly Json[]) => liftChildren(withoutSentLinks(fields));

function liftScreen(screen: Json): Json {
  if (!isPlainObject(screen)) return screen;
  const next: Record<string, Json> = { ...screen };
  if (Array.isArray(screen.fields)) next.fields = liftFields(screen.fields);
  if (Array.isArray(screen.sections)) {
    next.sections = screen.sections.map((section) =>
      isPlainObject(section) && Array.isArray(section.fields) ? { ...section, fields: liftFields(section.fields) } : section,
    );
  }
  return next;
}

/** The document with every nested child field lifted beside its parent. Anything that is not a document passes through. */
export function liftNestedFields(document: Json): Json {
  if (!isPlainObject(document) || !isPlainObject(document.screens)) return document;
  const screens: Record<string, Json> = {};
  for (const [name, screen] of Object.entries(document.screens)) screens[name] = liftScreen(screen);
  return { ...document, screens };
}

/**
 * What a sender wrote, in the shape the resolver works on: the document's own `version` is read as `configVersion`
 * (a sender that sends both keeps `configVersion`), and nested child fields are lifted beside their parent.
 */
export function ingestServerDocument(sent: Json): Json {
  if (!isPlainObject(sent)) return sent;
  const copy = copyJson(sent) as Record<string, Json>;
  if (copy.configVersion === undefined && 'version' in copy) {
    copy.configVersion = copy.version;
    delete copy.version;
  }
  return liftNestedFields(copy);
}
