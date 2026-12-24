// Course notes are not included in this repository. Add { id, domain, md } chapters per exam id.
export const THEORY = {};

export const titleOf = (md) => (md.match(/^#\s+(.+)$/m) || [, 'Untitled'])[1].trim();
