#!/usr/bin/env bun
// @bun
var __commonJS = (cb, mod) => () => (mod || cb((mod = { exports: {} }).exports, mod), mod.exports);
var __require = import.meta.require;

var require_identity = __commonJS(function(exports) {
  var ALIAS = Symbol.for("yaml.alias");
  var DOC = Symbol.for("yaml.document");
  var MAP = Symbol.for("yaml.map");
  var PAIR = Symbol.for("yaml.pair");
  var SCALAR = Symbol.for("yaml.scalar");
  var SEQ = Symbol.for("yaml.seq");
  var NODE_TYPE = Symbol.for("yaml.node.type");
  var isAlias = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === ALIAS;
  var isDocument = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === DOC;
  var isMap = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === MAP;
  var isPair = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === PAIR;
  var isScalar = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SCALAR;
  var isSeq = (node) => !!node && typeof node === "object" && node[NODE_TYPE] === SEQ;
  function isCollection(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case MAP:
        case SEQ:
          return true;
      }
    return false;
  }
  function isNode(node) {
    if (node && typeof node === "object")
      switch (node[NODE_TYPE]) {
        case ALIAS:
        case MAP:
        case SCALAR:
        case SEQ:
          return true;
      }
    return false;
  }
  var hasAnchor = (node) => (isScalar(node) || isCollection(node)) && !!node.anchor;
  exports.ALIAS = ALIAS;
  exports.DOC = DOC;
  exports.MAP = MAP;
  exports.NODE_TYPE = NODE_TYPE;
  exports.PAIR = PAIR;
  exports.SCALAR = SCALAR;
  exports.SEQ = SEQ;
  exports.hasAnchor = hasAnchor;
  exports.isAlias = isAlias;
  exports.isCollection = isCollection;
  exports.isDocument = isDocument;
  exports.isMap = isMap;
  exports.isNode = isNode;
  exports.isPair = isPair;
  exports.isScalar = isScalar;
  exports.isSeq = isSeq;
});

var require_visit = __commonJS(function(exports) {
  var identity = require_identity();
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove node");
  function visit(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (identity.isDocument(node)) {
      const cd = visit_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      visit_(null, node, visitor_, Object.freeze([]));
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  function visit_(key, node, visitor, path) {
    const ctrl = callVisitor(key, node, visitor, path);
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visit_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
          const ci = visit_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (identity.isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = visit_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = visit_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  async function visitAsync(node, visitor) {
    const visitor_ = initVisitor(visitor);
    if (identity.isDocument(node)) {
      const cd = await visitAsync_(null, node.contents, visitor_, Object.freeze([node]));
      if (cd === REMOVE)
        node.contents = null;
    } else
      await visitAsync_(null, node, visitor_, Object.freeze([]));
  }
  visitAsync.BREAK = BREAK;
  visitAsync.SKIP = SKIP;
  visitAsync.REMOVE = REMOVE;
  async function visitAsync_(key, node, visitor, path) {
    const ctrl = await callVisitor(key, node, visitor, path);
    if (identity.isNode(ctrl) || identity.isPair(ctrl)) {
      replaceNode(key, path, ctrl);
      return visitAsync_(key, ctrl, visitor, path);
    }
    if (typeof ctrl !== "symbol") {
      if (identity.isCollection(node)) {
        path = Object.freeze(path.concat(node));
        for (let i = 0;i < node.items.length; ++i) {
          const ci = await visitAsync_(i, node.items[i], visitor, path);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            node.items.splice(i, 1);
            i -= 1;
          }
        }
      } else if (identity.isPair(node)) {
        path = Object.freeze(path.concat(node));
        const ck = await visitAsync_("key", node.key, visitor, path);
        if (ck === BREAK)
          return BREAK;
        else if (ck === REMOVE)
          node.key = null;
        const cv = await visitAsync_("value", node.value, visitor, path);
        if (cv === BREAK)
          return BREAK;
        else if (cv === REMOVE)
          node.value = null;
      }
    }
    return ctrl;
  }
  function initVisitor(visitor) {
    if (typeof visitor === "object" && (visitor.Collection || visitor.Node || visitor.Value)) {
      return Object.assign({
        Alias: visitor.Node,
        Map: visitor.Node,
        Scalar: visitor.Node,
        Seq: visitor.Node
      }, visitor.Value && {
        Map: visitor.Value,
        Scalar: visitor.Value,
        Seq: visitor.Value
      }, visitor.Collection && {
        Map: visitor.Collection,
        Seq: visitor.Collection
      }, visitor);
    }
    return visitor;
  }
  function callVisitor(key, node, visitor, path) {
    if (typeof visitor === "function")
      return visitor(key, node, path);
    if (identity.isMap(node))
      return visitor.Map?.(key, node, path);
    if (identity.isSeq(node))
      return visitor.Seq?.(key, node, path);
    if (identity.isPair(node))
      return visitor.Pair?.(key, node, path);
    if (identity.isScalar(node))
      return visitor.Scalar?.(key, node, path);
    if (identity.isAlias(node))
      return visitor.Alias?.(key, node, path);
    return;
  }
  function replaceNode(key, path, node) {
    const parent = path[path.length - 1];
    if (identity.isCollection(parent)) {
      parent.items[key] = node;
    } else if (identity.isPair(parent)) {
      if (key === "key")
        parent.key = node;
      else
        parent.value = node;
    } else if (identity.isDocument(parent)) {
      parent.contents = node;
    } else {
      const pt = identity.isAlias(parent) ? "alias" : "scalar";
      throw new Error(`Cannot replace node with ${pt} parent`);
    }
  }
  exports.visit = visit;
  exports.visitAsync = visitAsync;
});

var require_directives = __commonJS(function(exports) {
  var identity = require_identity();
  var visit = require_visit();
  var escapeChars = {
    "!": "%21",
    ",": "%2C",
    "[": "%5B",
    "]": "%5D",
    "{": "%7B",
    "}": "%7D"
  };
  var escapeTagName = (tn) => tn.replace(/[!,[\]{}]/g, (ch) => escapeChars[ch]);

  class Directives {
    constructor(yaml, tags) {
      this.docStart = null;
      this.docEnd = false;
      this.yaml = Object.assign({}, Directives.defaultYaml, yaml);
      this.tags = Object.assign({}, Directives.defaultTags, tags);
    }
    clone() {
      const copy = new Directives(this.yaml, this.tags);
      copy.docStart = this.docStart;
      return copy;
    }
    atDocument() {
      const res = new Directives(this.yaml, this.tags);
      switch (this.yaml.version) {
        case "1.1":
          this.atNextDocument = true;
          break;
        case "1.2":
          this.atNextDocument = false;
          this.yaml = {
            explicit: Directives.defaultYaml.explicit,
            version: "1.2"
          };
          this.tags = Object.assign({}, Directives.defaultTags);
          break;
      }
      return res;
    }
    add(line, onError) {
      if (this.atNextDocument) {
        this.yaml = { explicit: Directives.defaultYaml.explicit, version: "1.1" };
        this.tags = Object.assign({}, Directives.defaultTags);
        this.atNextDocument = false;
      }
      const parts = line.trim().split(/[ \t]+/);
      const name = parts.shift();
      switch (name) {
        case "%TAG": {
          if (parts.length !== 2) {
            onError(0, "%TAG directive should contain exactly two parts");
            if (parts.length < 2)
              return false;
          }
          const [handle, prefix] = parts;
          this.tags[handle] = prefix;
          return true;
        }
        case "%YAML": {
          this.yaml.explicit = true;
          if (parts.length !== 1) {
            onError(0, "%YAML directive should contain exactly one part");
            return false;
          }
          const [version] = parts;
          if (version === "1.1" || version === "1.2") {
            this.yaml.version = version;
            return true;
          } else {
            const isValid = /^\d+\.\d+$/.test(version);
            onError(6, `Unsupported YAML version ${version}`, isValid);
            return false;
          }
        }
        default:
          onError(0, `Unknown directive ${name}`, true);
          return false;
      }
    }
    tagName(source, onError) {
      if (source === "!")
        return "!";
      if (source[0] !== "!") {
        onError(`Not a valid tag: ${source}`);
        return null;
      }
      if (source[1] === "<") {
        const verbatim = source.slice(2, -1);
        if (verbatim === "!" || verbatim === "!!") {
          onError(`Verbatim tags aren't resolved, so ${source} is invalid.`);
          return null;
        }
        if (source[source.length - 1] !== ">")
          onError("Verbatim tags must end with a >");
        return verbatim;
      }
      const [, handle, suffix] = source.match(/^(.*!)([^!]*)$/s);
      if (!suffix)
        onError(`The ${source} tag has no suffix`);
      const prefix = this.tags[handle];
      if (prefix) {
        try {
          return prefix + decodeURIComponent(suffix);
        } catch (error) {
          onError(String(error));
          return null;
        }
      }
      if (handle === "!")
        return source;
      onError(`Could not resolve tag: ${source}`);
      return null;
    }
    tagString(tag) {
      for (const [handle, prefix] of Object.entries(this.tags)) {
        if (tag.startsWith(prefix))
          return handle + escapeTagName(tag.substring(prefix.length));
      }
      return tag[0] === "!" ? tag : `!<${tag}>`;
    }
    toString(doc) {
      const lines = this.yaml.explicit ? [`%YAML ${this.yaml.version || "1.2"}`] : [];
      const tagEntries = Object.entries(this.tags);
      let tagNames;
      if (doc && tagEntries.length > 0 && identity.isNode(doc.contents)) {
        const tags = {};
        visit.visit(doc.contents, (_key, node) => {
          if (identity.isNode(node) && node.tag)
            tags[node.tag] = true;
        });
        tagNames = Object.keys(tags);
      } else
        tagNames = [];
      for (const [handle, prefix] of tagEntries) {
        if (handle === "!!" && prefix === "tag:yaml.org,2002:")
          continue;
        if (!doc || tagNames.some((tn) => tn.startsWith(prefix)))
          lines.push(`%TAG ${handle} ${prefix}`);
      }
      return lines.join(`
`);
    }
  }
  Directives.defaultYaml = { explicit: false, version: "1.2" };
  Directives.defaultTags = { "!!": "tag:yaml.org,2002:" };
  exports.Directives = Directives;
});

var require_anchors = __commonJS(function(exports) {
  var identity = require_identity();
  var visit = require_visit();
  function anchorIsValid(anchor) {
    if (/[\x00-\x19\s,[\]{}]/.test(anchor)) {
      const sa = JSON.stringify(anchor);
      const msg = `Anchor must not contain whitespace or control characters: ${sa}`;
      throw new Error(msg);
    }
    return true;
  }
  function anchorNames(root) {
    const anchors = new Set;
    visit.visit(root, {
      Value(_key, node) {
        if (node.anchor)
          anchors.add(node.anchor);
      }
    });
    return anchors;
  }
  function findNewAnchor(prefix, exclude) {
    for (let i = 1;; ++i) {
      const name = `${prefix}${i}`;
      if (!exclude.has(name))
        return name;
    }
  }
  function createNodeAnchors(doc, prefix) {
    const aliasObjects = [];
    const sourceObjects = new Map;
    let prevAnchors = null;
    return {
      onAnchor: (source) => {
        aliasObjects.push(source);
        prevAnchors ?? (prevAnchors = anchorNames(doc));
        const anchor = findNewAnchor(prefix, prevAnchors);
        prevAnchors.add(anchor);
        return anchor;
      },
      setAnchors: () => {
        for (const source of aliasObjects) {
          const ref = sourceObjects.get(source);
          if (typeof ref === "object" && ref.anchor && (identity.isScalar(ref.node) || identity.isCollection(ref.node))) {
            ref.node.anchor = ref.anchor;
          } else {
            const error = new Error("Failed to resolve repeated object (this should not happen)");
            error.source = source;
            throw error;
          }
        }
      },
      sourceObjects
    };
  }
  exports.anchorIsValid = anchorIsValid;
  exports.anchorNames = anchorNames;
  exports.createNodeAnchors = createNodeAnchors;
  exports.findNewAnchor = findNewAnchor;
});

var require_applyReviver = __commonJS(function(exports) {
  function applyReviver(reviver, obj, key, val) {
    if (val && typeof val === "object") {
      if (Array.isArray(val)) {
        for (let i = 0, len = val.length;i < len; ++i) {
          const v0 = val[i];
          const v1 = applyReviver(reviver, val, String(i), v0);
          if (v1 === undefined)
            delete val[i];
          else if (v1 !== v0)
            val[i] = v1;
        }
      } else if (val instanceof Map) {
        for (const k of Array.from(val.keys())) {
          const v0 = val.get(k);
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            val.delete(k);
          else if (v1 !== v0)
            val.set(k, v1);
        }
      } else if (val instanceof Set) {
        for (const v0 of Array.from(val)) {
          const v1 = applyReviver(reviver, val, v0, v0);
          if (v1 === undefined)
            val.delete(v0);
          else if (v1 !== v0) {
            val.delete(v0);
            val.add(v1);
          }
        }
      } else {
        for (const [k, v0] of Object.entries(val)) {
          const v1 = applyReviver(reviver, val, k, v0);
          if (v1 === undefined)
            delete val[k];
          else if (v1 !== v0)
            val[k] = v1;
        }
      }
    }
    return reviver.call(obj, key, val);
  }
  exports.applyReviver = applyReviver;
});

var require_toJS = __commonJS(function(exports) {
  var identity = require_identity();
  function toJS(value, arg, ctx) {
    if (Array.isArray(value))
      return value.map((v, i) => toJS(v, String(i), ctx));
    if (value && typeof value.toJSON === "function") {
      if (!ctx || !identity.hasAnchor(value))
        return value.toJSON(arg, ctx);
      const data = { aliasCount: 0, count: 1, res: undefined };
      ctx.anchors.set(value, data);
      ctx.onCreate = (res) => {
        data.res = res;
        delete ctx.onCreate;
      };
      const res = value.toJSON(arg, ctx);
      if (ctx.onCreate)
        ctx.onCreate(res);
      return res;
    }
    if (typeof value === "bigint" && !ctx?.keep)
      return Number(value);
    return value;
  }
  exports.toJS = toJS;
});

var require_Node = __commonJS(function(exports) {
  var applyReviver = require_applyReviver();
  var identity = require_identity();
  var toJS = require_toJS();

  class NodeBase {
    constructor(type) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: type });
    }
    clone() {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    toJS(doc, { mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      if (!identity.isDocument(doc))
        throw new TypeError("A document argument is required");
      const ctx = {
        anchors: new Map,
        doc,
        keep: true,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this, "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res } of ctx.anchors.values())
          onAnchor(res, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
  }
  exports.NodeBase = NodeBase;
});

var require_Alias = __commonJS(function(exports) {
  var anchors = require_anchors();
  var visit = require_visit();
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();

  class Alias extends Node.NodeBase {
    constructor(source) {
      super(identity.ALIAS);
      this.source = source;
      Object.defineProperty(this, "tag", {
        set() {
          throw new Error("Alias nodes cannot have tags");
        }
      });
    }
    resolve(doc, ctx) {
      if (ctx?.maxAliasCount === 0)
        throw new ReferenceError("Alias resolution is disabled");
      let nodes;
      if (ctx?.aliasResolveCache) {
        nodes = ctx.aliasResolveCache;
      } else {
        nodes = [];
        visit.visit(doc, {
          Node: (_key, node) => {
            if (identity.isAlias(node) || identity.hasAnchor(node))
              nodes.push(node);
          }
        });
        if (ctx)
          ctx.aliasResolveCache = nodes;
      }
      let found = undefined;
      for (const node of nodes) {
        if (node === this)
          break;
        if (node.anchor === this.source)
          found = node;
      }
      if (found && ctx) {
        const { anchors, doc, maxAliasCount } = ctx;
        let data = anchors.get(found);
        if (!data) {
          toJS.toJS(found, null, ctx);
          data = anchors.get(found);
        }
        if (data?.res === undefined) {
          const msg = "This should not happen: Alias anchor was not resolved?";
          throw new ReferenceError(msg);
        }
        if (maxAliasCount >= 0) {
          data.count += 1;
          if (data.aliasCount === 0)
            data.aliasCount = getAliasCount(doc, found, anchors);
          if (data.count * data.aliasCount > maxAliasCount) {
            const msg = "Excessive alias count indicates a resource exhaustion attack";
            throw new ReferenceError(msg);
          }
        }
      }
      return found;
    }
    toJSON(_arg, ctx) {
      if (!ctx)
        return { source: this.source };
      const source = this.resolve(ctx.doc, ctx);
      if (!source) {
        const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
        throw new ReferenceError(msg);
      }
      return ctx.anchors.get(source).res;
    }
    toString(ctx, _onComment, _onChompKeep) {
      const src = `*${this.source}`;
      if (ctx) {
        anchors.anchorIsValid(this.source);
        if (ctx.options.verifyAliasOrder && !ctx.anchors.has(this.source)) {
          const msg = `Unresolved alias (the anchor must be set before the alias): ${this.source}`;
          throw new Error(msg);
        }
        if (ctx.implicitKey)
          return `${src} `;
      }
      return src;
    }
  }
  function getAliasCount(doc, node, anchors) {
    if (identity.isAlias(node)) {
      const source = node.resolve(doc);
      const anchor = anchors && source && anchors.get(source);
      return anchor ? anchor.count * anchor.aliasCount : 0;
    } else if (identity.isCollection(node)) {
      let count = 0;
      for (const item of node.items) {
        const c = getAliasCount(doc, item, anchors);
        if (c > count)
          count = c;
      }
      return count;
    } else if (identity.isPair(node)) {
      const kc = getAliasCount(doc, node.key, anchors);
      const vc = getAliasCount(doc, node.value, anchors);
      return Math.max(kc, vc);
    }
    return 1;
  }
  exports.Alias = Alias;
});

var require_Scalar = __commonJS(function(exports) {
  var identity = require_identity();
  var Node = require_Node();
  var toJS = require_toJS();
  var isScalarValue = (value) => !value || typeof value !== "function" && typeof value !== "object";

  class Scalar extends Node.NodeBase {
    constructor(value) {
      super(identity.SCALAR);
      this.value = value;
    }
    toJSON(arg, ctx) {
      return ctx?.keep ? this.value : toJS.toJS(this.value, arg, ctx);
    }
    toString() {
      return String(this.value);
    }
  }
  Scalar.BLOCK_FOLDED = "BLOCK_FOLDED";
  Scalar.BLOCK_LITERAL = "BLOCK_LITERAL";
  Scalar.PLAIN = "PLAIN";
  Scalar.QUOTE_DOUBLE = "QUOTE_DOUBLE";
  Scalar.QUOTE_SINGLE = "QUOTE_SINGLE";
  exports.Scalar = Scalar;
  exports.isScalarValue = isScalarValue;
});

var require_createNode = __commonJS(function(exports) {
  var Alias = require_Alias();
  var identity = require_identity();
  var Scalar = require_Scalar();
  var defaultTagPrefix = "tag:yaml.org,2002:";
  function findTagObject(value, tagName, tags) {
    if (tagName) {
      const match = tags.filter((t) => t.tag === tagName);
      const tagObj = match.find((t) => !t.format) ?? match[0];
      if (!tagObj)
        throw new Error(`Tag ${tagName} not found`);
      return tagObj;
    }
    return tags.find((t) => t.identify?.(value) && !t.format);
  }
  function createNode(value, tagName, ctx) {
    if (identity.isDocument(value))
      value = value.contents;
    if (identity.isNode(value))
      return value;
    if (identity.isPair(value)) {
      const map = ctx.schema[identity.MAP].createNode?.(ctx.schema, null, ctx);
      map.items.push(value);
      return map;
    }
    if (value instanceof String || value instanceof Number || value instanceof Boolean || typeof BigInt !== "undefined" && value instanceof BigInt) {
      value = value.valueOf();
    }
    const { aliasDuplicateObjects, onAnchor, onTagObj, schema, sourceObjects } = ctx;
    let ref = undefined;
    if (aliasDuplicateObjects && value && typeof value === "object") {
      ref = sourceObjects.get(value);
      if (ref) {
        ref.anchor ?? (ref.anchor = onAnchor(value));
        return new Alias.Alias(ref.anchor);
      } else {
        ref = { anchor: null, node: null };
        sourceObjects.set(value, ref);
      }
    }
    if (tagName?.startsWith("!!"))
      tagName = defaultTagPrefix + tagName.slice(2);
    let tagObj = findTagObject(value, tagName, schema.tags);
    if (!tagObj) {
      if (value && typeof value.toJSON === "function") {
        value = value.toJSON();
      }
      if (!value || typeof value !== "object") {
        const node = new Scalar.Scalar(value);
        if (ref)
          ref.node = node;
        return node;
      }
      tagObj = value instanceof Map ? schema[identity.MAP] : (Symbol.iterator in Object(value)) ? schema[identity.SEQ] : schema[identity.MAP];
    }
    if (onTagObj) {
      onTagObj(tagObj);
      delete ctx.onTagObj;
    }
    const node = tagObj?.createNode ? tagObj.createNode(ctx.schema, value, ctx) : typeof tagObj?.nodeClass?.from === "function" ? tagObj.nodeClass.from(ctx.schema, value, ctx) : new Scalar.Scalar(value);
    if (tagName)
      node.tag = tagName;
    else if (!tagObj.default)
      node.tag = tagObj.tag;
    if (ref)
      ref.node = node;
    return node;
  }
  exports.createNode = createNode;
});

var require_Collection = __commonJS(function(exports) {
  var createNode = require_createNode();
  var identity = require_identity();
  var Node = require_Node();
  function collectionFromPath(schema, path, value) {
    let v = value;
    for (let i = path.length - 1;i >= 0; --i) {
      const k = path[i];
      if (typeof k === "number" && Number.isInteger(k) && k >= 0) {
        const a = [];
        a[k] = v;
        v = a;
      } else {
        v = new Map([[k, v]]);
      }
    }
    return createNode.createNode(v, undefined, {
      aliasDuplicateObjects: false,
      keepUndefined: false,
      onAnchor: () => {
        throw new Error("This should not happen, please report a bug.");
      },
      schema,
      sourceObjects: new Map
    });
  }
  var isEmptyPath = (path) => path == null || typeof path === "object" && !!path[Symbol.iterator]().next().done;

  class Collection extends Node.NodeBase {
    constructor(type, schema) {
      super(type);
      Object.defineProperty(this, "schema", {
        value: schema,
        configurable: true,
        enumerable: false,
        writable: true
      });
    }
    clone(schema) {
      const copy = Object.create(Object.getPrototypeOf(this), Object.getOwnPropertyDescriptors(this));
      if (schema)
        copy.schema = schema;
      copy.items = copy.items.map((it) => identity.isNode(it) || identity.isPair(it) ? it.clone(schema) : it);
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    addIn(path, value) {
      if (isEmptyPath(path))
        this.add(value);
      else {
        const [key, ...rest] = path;
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.addIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
    deleteIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.delete(key);
      const node = this.get(key, true);
      if (identity.isCollection(node))
        return node.deleteIn(rest);
      else
        throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
    }
    getIn(path, keepScalar) {
      const [key, ...rest] = path;
      const node = this.get(key, true);
      if (rest.length === 0)
        return !keepScalar && identity.isScalar(node) ? node.value : node;
      else
        return identity.isCollection(node) ? node.getIn(rest, keepScalar) : undefined;
    }
    hasAllNullValues(allowScalar) {
      return this.items.every((node) => {
        if (!identity.isPair(node))
          return false;
        const n = node.value;
        return n == null || allowScalar && identity.isScalar(n) && n.value == null && !n.commentBefore && !n.comment && !n.tag;
      });
    }
    hasIn(path) {
      const [key, ...rest] = path;
      if (rest.length === 0)
        return this.has(key);
      const node = this.get(key, true);
      return identity.isCollection(node) ? node.hasIn(rest) : false;
    }
    setIn(path, value) {
      const [key, ...rest] = path;
      if (rest.length === 0) {
        this.set(key, value);
      } else {
        const node = this.get(key, true);
        if (identity.isCollection(node))
          node.setIn(rest, value);
        else if (node === undefined && this.schema)
          this.set(key, collectionFromPath(this.schema, rest, value));
        else
          throw new Error(`Expected YAML collection at ${key}. Remaining path: ${rest}`);
      }
    }
  }
  exports.Collection = Collection;
  exports.collectionFromPath = collectionFromPath;
  exports.isEmptyPath = isEmptyPath;
});

var require_stringifyComment = __commonJS(function(exports) {
  var stringifyComment = (str) => str.replace(/^(?!$)(?: $)?/gm, "#");
  function indentComment(comment, indent) {
    if (/^\n+$/.test(comment))
      return comment.substring(1);
    return indent ? comment.replace(/^(?! *$)/gm, indent) : comment;
  }
  var lineComment = (str, indent, comment) => str.endsWith(`
`) ? indentComment(comment, indent) : comment.includes(`
`) ? `
` + indentComment(comment, indent) : (str.endsWith(" ") ? "" : " ") + comment;
  exports.indentComment = indentComment;
  exports.lineComment = lineComment;
  exports.stringifyComment = stringifyComment;
});

var require_foldFlowLines = __commonJS(function(exports) {
  var FOLD_FLOW = "flow";
  var FOLD_BLOCK = "block";
  var FOLD_QUOTED = "quoted";
  function foldFlowLines(text, indent, mode = "flow", { indentAtStart, lineWidth = 80, minContentWidth = 20, onFold, onOverflow } = {}) {
    if (!lineWidth || lineWidth < 0)
      return text;
    if (lineWidth < minContentWidth)
      minContentWidth = 0;
    const endStep = Math.max(1 + minContentWidth, 1 + lineWidth - indent.length);
    if (text.length <= endStep)
      return text;
    const folds = [];
    const escapedFolds = {};
    let end = lineWidth - indent.length;
    if (typeof indentAtStart === "number") {
      if (indentAtStart > lineWidth - Math.max(2, minContentWidth))
        folds.push(0);
      else
        end = lineWidth - indentAtStart;
    }
    let split = undefined;
    let prev = undefined;
    let overflow = false;
    let i = -1;
    let escStart = -1;
    let escEnd = -1;
    if (mode === FOLD_BLOCK) {
      i = consumeMoreIndentedLines(text, i, indent.length);
      if (i !== -1)
        end = i + endStep;
    }
    for (let ch;ch = text[i += 1]; ) {
      if (mode === FOLD_QUOTED && ch === "\\") {
        escStart = i;
        switch (text[i + 1]) {
          case "x":
            i += 3;
            break;
          case "u":
            i += 5;
            break;
          case "U":
            i += 9;
            break;
          default:
            i += 1;
        }
        escEnd = i;
      }
      if (ch === `
`) {
        if (mode === FOLD_BLOCK)
          i = consumeMoreIndentedLines(text, i, indent.length);
        end = i + indent.length + endStep;
        split = undefined;
      } else {
        if (ch === " " && prev && prev !== " " && prev !== `
` && prev !== "\t") {
          const next = text[i + 1];
          if (next && next !== " " && next !== `
` && next !== "\t")
            split = i;
        }
        if (i >= end) {
          if (split) {
            folds.push(split);
            end = split + endStep;
            split = undefined;
          } else if (mode === FOLD_QUOTED) {
            while (prev === " " || prev === "\t") {
              prev = ch;
              ch = text[i += 1];
              overflow = true;
            }
            const j = i > escEnd + 1 ? i - 2 : escStart - 1;
            if (escapedFolds[j])
              return text;
            folds.push(j);
            escapedFolds[j] = true;
            end = j + endStep;
            split = undefined;
          } else {
            overflow = true;
          }
        }
      }
      prev = ch;
    }
    if (overflow && onOverflow)
      onOverflow();
    if (folds.length === 0)
      return text;
    if (onFold)
      onFold();
    let res = text.slice(0, folds[0]);
    for (let i = 0;i < folds.length; ++i) {
      const fold = folds[i];
      const end = folds[i + 1] || text.length;
      if (fold === 0)
        res = `
${indent}${text.slice(0, end)}`;
      else {
        if (mode === FOLD_QUOTED && escapedFolds[fold])
          res += `${text[fold]}\\`;
        res += `
${indent}${text.slice(fold + 1, end)}`;
      }
    }
    return res;
  }
  function consumeMoreIndentedLines(text, i, indent) {
    let end = i;
    let start = i + 1;
    let ch = text[start];
    while (ch === " " || ch === "\t") {
      if (i < start + indent) {
        ch = text[++i];
      } else {
        do {
          ch = text[++i];
        } while (ch && ch !== `
`);
        end = i;
        start = i + 1;
        ch = text[start];
      }
    }
    return end;
  }
  exports.FOLD_BLOCK = FOLD_BLOCK;
  exports.FOLD_FLOW = FOLD_FLOW;
  exports.FOLD_QUOTED = FOLD_QUOTED;
  exports.foldFlowLines = foldFlowLines;
});

var require_stringifyString = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var foldFlowLines = require_foldFlowLines();
  var getFoldOptions = (ctx, isBlock) => ({
    indentAtStart: isBlock ? ctx.indent.length : ctx.indentAtStart,
    lineWidth: ctx.options.lineWidth,
    minContentWidth: ctx.options.minContentWidth
  });
  var containsDocumentMarker = (str) => /^(%|---|\.\.\.)/m.test(str);
  function lineLengthOverLimit(str, lineWidth, indentLength) {
    if (!lineWidth || lineWidth < 0)
      return false;
    const limit = lineWidth - indentLength;
    const strLen = str.length;
    if (strLen <= limit)
      return false;
    for (let i = 0, start = 0;i < strLen; ++i) {
      if (str[i] === `
`) {
        if (i - start > limit)
          return true;
        start = i + 1;
        if (strLen - start <= limit)
          return false;
      }
    }
    return true;
  }
  function doubleQuotedString(value, ctx) {
    const json = JSON.stringify(value);
    if (ctx.options.doubleQuotedAsJSON)
      return json;
    const { implicitKey } = ctx;
    const minMultiLineLength = ctx.options.doubleQuotedMinMultiLineLength;
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    let str = "";
    let start = 0;
    for (let i = 0, ch = json[i];ch; ch = json[++i]) {
      if (ch === " " && json[i + 1] === "\\" && json[i + 2] === "n") {
        str += json.slice(start, i) + "\\ ";
        i += 1;
        start = i;
        ch = "\\";
      }
      if (ch === "\\")
        switch (json[i + 1]) {
          case "u":
            {
              str += json.slice(start, i);
              const code = json.substr(i + 2, 4);
              switch (code) {
                case "0000":
                  str += "\\0";
                  break;
                case "0007":
                  str += "\\a";
                  break;
                case "000b":
                  str += "\\v";
                  break;
                case "001b":
                  str += "\\e";
                  break;
                case "0085":
                  str += "\\N";
                  break;
                case "00a0":
                  str += "\\_";
                  break;
                case "2028":
                  str += "\\L";
                  break;
                case "2029":
                  str += "\\P";
                  break;
                default:
                  if (code.substr(0, 2) === "00")
                    str += "\\x" + code.substr(2);
                  else
                    str += json.substr(i, 6);
              }
              i += 5;
              start = i + 1;
            }
            break;
          case "n":
            if (implicitKey || json[i + 2] === '"' || json.length < minMultiLineLength) {
              i += 1;
            } else {
              str += json.slice(start, i) + `

`;
              while (json[i + 2] === "\\" && json[i + 3] === "n" && json[i + 4] !== '"') {
                str += `
`;
                i += 2;
              }
              str += indent;
              if (json[i + 2] === " ")
                str += "\\";
              i += 1;
              start = i + 1;
            }
            break;
          default:
            i += 1;
        }
    }
    str = start ? str + json.slice(start) : json;
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_QUOTED, getFoldOptions(ctx, false));
  }
  function singleQuotedString(value, ctx) {
    if (ctx.options.singleQuote === false || ctx.implicitKey && value.includes(`
`) || /[ \t]\n|\n[ \t]/.test(value))
      return doubleQuotedString(value, ctx);
    const indent = ctx.indent || (containsDocumentMarker(value) ? "  " : "");
    const res = "'" + value.replace(/'/g, "''").replace(/\n+/g, `$&
${indent}`) + "'";
    return ctx.implicitKey ? res : foldFlowLines.foldFlowLines(res, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function quotedString(value, ctx) {
    const { singleQuote } = ctx.options;
    let qs;
    if (singleQuote === false)
      qs = doubleQuotedString;
    else {
      const hasDouble = value.includes('"');
      const hasSingle = value.includes("'");
      if (hasDouble && !hasSingle)
        qs = singleQuotedString;
      else if (hasSingle && !hasDouble)
        qs = doubleQuotedString;
      else
        qs = singleQuote ? singleQuotedString : doubleQuotedString;
    }
    return qs(value, ctx);
  }
  var blockEndNewlines;
  try {
    blockEndNewlines = new RegExp(`(^|(?<!
))
+(?!
|$)`, "g");
  } catch {
    blockEndNewlines = /\n+(?!\n|$)/g;
  }
  function blockString({ comment, type, value }, ctx, onComment, onChompKeep) {
    const { blockQuote, commentString, lineWidth } = ctx.options;
    if (!blockQuote || /\n[\t ]+$/.test(value)) {
      return quotedString(value, ctx);
    }
    const indent = ctx.indent || (ctx.forceBlockIndent || containsDocumentMarker(value) ? "  " : "");
    const literal = blockQuote === "literal" ? true : blockQuote === "folded" || type === Scalar.Scalar.BLOCK_FOLDED ? false : type === Scalar.Scalar.BLOCK_LITERAL ? true : !lineLengthOverLimit(value, lineWidth, indent.length);
    if (!value)
      return literal ? `|
` : `>
`;
    let chomp;
    let endStart;
    for (endStart = value.length;endStart > 0; --endStart) {
      const ch = value[endStart - 1];
      if (ch !== `
` && ch !== "\t" && ch !== " ")
        break;
    }
    let end = value.substring(endStart);
    const endNlPos = end.indexOf(`
`);
    if (endNlPos === -1) {
      chomp = "-";
    } else if (value === end || endNlPos !== end.length - 1) {
      chomp = "+";
      if (onChompKeep)
        onChompKeep();
    } else {
      chomp = "";
    }
    if (end) {
      value = value.slice(0, -end.length);
      if (end[end.length - 1] === `
`)
        end = end.slice(0, -1);
      end = end.replace(blockEndNewlines, `$&${indent}`);
    }
    let startWithSpace = false;
    let startEnd;
    let startNlPos = -1;
    for (startEnd = 0;startEnd < value.length; ++startEnd) {
      const ch = value[startEnd];
      if (ch === " ")
        startWithSpace = true;
      else if (ch === `
`)
        startNlPos = startEnd;
      else
        break;
    }
    let start = value.substring(0, startNlPos < startEnd ? startNlPos + 1 : startEnd);
    if (start) {
      value = value.substring(start.length);
      start = start.replace(/\n+/g, `$&${indent}`);
    }
    const indentSize = indent ? "2" : "1";
    let header = (startWithSpace ? indentSize : "") + chomp;
    if (comment) {
      header += " " + commentString(comment.replace(/ ?[\r\n]+/g, " "));
      if (onComment)
        onComment();
    }
    if (!literal) {
      const foldedValue = value.replace(/\n+/g, `
$&`).replace(/(?:^|\n)([\t ].*)(?:([\n\t ]*)\n(?![\n\t ]))?/g, "$1$2").replace(/\n+/g, `$&${indent}`);
      let literalFallback = false;
      const foldOptions = getFoldOptions(ctx, true);
      if (blockQuote !== "folded" && type !== Scalar.Scalar.BLOCK_FOLDED) {
        foldOptions.onOverflow = () => {
          literalFallback = true;
        };
      }
      const body = foldFlowLines.foldFlowLines(`${start}${foldedValue}${end}`, indent, foldFlowLines.FOLD_BLOCK, foldOptions);
      if (!literalFallback)
        return `>${header}
${indent}${body}`;
    }
    value = value.replace(/\n+/g, `$&${indent}`);
    return `|${header}
${indent}${start}${value}${end}`;
  }
  function plainString(item, ctx, onComment, onChompKeep) {
    const { type, value } = item;
    const { actualString, implicitKey, indent, indentStep, inFlow } = ctx;
    if (implicitKey && value.includes(`
`) || inFlow && /[[\]{},]/.test(value)) {
      return quotedString(value, ctx);
    }
    if (/^[\n\t ,[\]{}#&*!|>'"%@`]|^[?-]$|^[?-][ \t]|[\n:][ \t]|[ \t]\n|[\n\t ]#|[\n\t :]$/.test(value)) {
      return implicitKey || inFlow || !value.includes(`
`) ? quotedString(value, ctx) : blockString(item, ctx, onComment, onChompKeep);
    }
    if (!implicitKey && !inFlow && type !== Scalar.Scalar.PLAIN && value.includes(`
`)) {
      return blockString(item, ctx, onComment, onChompKeep);
    }
    if (containsDocumentMarker(value)) {
      if (indent === "") {
        ctx.forceBlockIndent = true;
        return blockString(item, ctx, onComment, onChompKeep);
      } else if (implicitKey && indent === indentStep) {
        return quotedString(value, ctx);
      }
    }
    const str = value.replace(/\n+/g, `$&
${indent}`);
    if (actualString) {
      const test = (tag) => tag.default && tag.tag !== "tag:yaml.org,2002:str" && tag.test?.test(str);
      const { compat, tags } = ctx.doc.schema;
      if (tags.some(test) || compat?.some(test))
        return quotedString(value, ctx);
    }
    return implicitKey ? str : foldFlowLines.foldFlowLines(str, indent, foldFlowLines.FOLD_FLOW, getFoldOptions(ctx, false));
  }
  function stringifyString(item, ctx, onComment, onChompKeep) {
    const { implicitKey, inFlow } = ctx;
    const ss = typeof item.value === "string" ? item : Object.assign({}, item, { value: String(item.value) });
    let { type } = item;
    if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
      if (/[\x00-\x08\x0b-\x1f\x7f-\x9f\u{D800}-\u{DFFF}]/u.test(ss.value))
        type = Scalar.Scalar.QUOTE_DOUBLE;
    }
    const _stringify = (_type) => {
      switch (_type) {
        case Scalar.Scalar.BLOCK_FOLDED:
        case Scalar.Scalar.BLOCK_LITERAL:
          return implicitKey || inFlow ? quotedString(ss.value, ctx) : blockString(ss, ctx, onComment, onChompKeep);
        case Scalar.Scalar.QUOTE_DOUBLE:
          return doubleQuotedString(ss.value, ctx);
        case Scalar.Scalar.QUOTE_SINGLE:
          return singleQuotedString(ss.value, ctx);
        case Scalar.Scalar.PLAIN:
          return plainString(ss, ctx, onComment, onChompKeep);
        default:
          return null;
      }
    };
    let res = _stringify(type);
    if (res === null) {
      const { defaultKeyType, defaultStringType } = ctx.options;
      const t = implicitKey && defaultKeyType || defaultStringType;
      res = _stringify(t);
      if (res === null)
        throw new Error(`Unsupported default string type ${t}`);
    }
    return res;
  }
  exports.stringifyString = stringifyString;
});

var require_stringify = __commonJS(function(exports) {
  var anchors = require_anchors();
  var identity = require_identity();
  var stringifyComment = require_stringifyComment();
  var stringifyString = require_stringifyString();
  function createStringifyContext(doc, options) {
    const opt = Object.assign({
      blockQuote: true,
      commentString: stringifyComment.stringifyComment,
      defaultKeyType: null,
      defaultStringType: "PLAIN",
      directives: null,
      doubleQuotedAsJSON: false,
      doubleQuotedMinMultiLineLength: 40,
      falseStr: "false",
      flowCollectionPadding: true,
      indentSeq: true,
      lineWidth: 80,
      minContentWidth: 20,
      nullStr: "null",
      simpleKeys: false,
      singleQuote: null,
      trailingComma: false,
      trueStr: "true",
      verifyAliasOrder: true
    }, doc.schema.toStringOptions, options);
    let inFlow;
    switch (opt.collectionStyle) {
      case "block":
        inFlow = false;
        break;
      case "flow":
        inFlow = true;
        break;
      default:
        inFlow = null;
    }
    return {
      anchors: new Set,
      doc,
      flowCollectionPadding: opt.flowCollectionPadding ? " " : "",
      indent: "",
      indentStep: typeof opt.indent === "number" ? " ".repeat(opt.indent) : "  ",
      inFlow,
      options: opt
    };
  }
  function getTagObject(tags, item) {
    if (item.tag) {
      const match = tags.filter((t) => t.tag === item.tag);
      if (match.length > 0)
        return match.find((t) => t.format === item.format) ?? match[0];
    }
    let tagObj = undefined;
    let obj;
    if (identity.isScalar(item)) {
      obj = item.value;
      let match = tags.filter((t) => t.identify?.(obj));
      if (match.length > 1) {
        const testMatch = match.filter((t) => t.test);
        if (testMatch.length > 0)
          match = testMatch;
      }
      tagObj = match.find((t) => t.format === item.format) ?? match.find((t) => !t.format);
    } else {
      obj = item;
      tagObj = tags.find((t) => t.nodeClass && obj instanceof t.nodeClass);
    }
    if (!tagObj) {
      const name = obj?.constructor?.name ?? (obj === null ? "null" : typeof obj);
      throw new Error(`Tag not resolved for ${name} value`);
    }
    return tagObj;
  }
  function stringifyProps(node, tagObj, { anchors: anchors$1, doc }) {
    if (!doc.directives)
      return "";
    const props = [];
    const anchor = (identity.isScalar(node) || identity.isCollection(node)) && node.anchor;
    if (anchor && anchors.anchorIsValid(anchor)) {
      anchors$1.add(anchor);
      props.push(`&${anchor}`);
    }
    const tag = node.tag ?? (tagObj.default ? null : tagObj.tag);
    if (tag)
      props.push(doc.directives.tagString(tag));
    return props.join(" ");
  }
  function stringify(item, ctx, onComment, onChompKeep) {
    if (identity.isPair(item))
      return item.toString(ctx, onComment, onChompKeep);
    if (identity.isAlias(item)) {
      if (ctx.doc.directives)
        return item.toString(ctx);
      if (ctx.resolvedAliases?.has(item)) {
        throw new TypeError(`Cannot stringify circular structure without alias nodes`);
      } else {
        if (ctx.resolvedAliases)
          ctx.resolvedAliases.add(item);
        else
          ctx.resolvedAliases = new Set([item]);
        item = item.resolve(ctx.doc);
      }
    }
    let tagObj = undefined;
    const node = identity.isNode(item) ? item : ctx.doc.createNode(item, { onTagObj: (o) => tagObj = o });
    tagObj ?? (tagObj = getTagObject(ctx.doc.schema.tags, node));
    const props = stringifyProps(node, tagObj, ctx);
    if (props.length > 0)
      ctx.indentAtStart = (ctx.indentAtStart ?? 0) + props.length + 1;
    const str = typeof tagObj.stringify === "function" ? tagObj.stringify(node, ctx, onComment, onChompKeep) : identity.isScalar(node) ? stringifyString.stringifyString(node, ctx, onComment, onChompKeep) : node.toString(ctx, onComment, onChompKeep);
    if (!props)
      return str;
    return identity.isScalar(node) || str[0] === "{" || str[0] === "[" ? `${props} ${str}` : `${props}
${ctx.indent}${str}`;
  }
  exports.createStringifyContext = createStringifyContext;
  exports.stringify = stringify;
});

var require_stringifyPair = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyPair({ key, value }, ctx, onComment, onChompKeep) {
    const { allNullValues, doc, indent, indentStep, options: { commentString, indentSeq, simpleKeys } } = ctx;
    let keyComment = identity.isNode(key) && key.comment || null;
    if (simpleKeys) {
      if (keyComment) {
        throw new Error("With simple keys, key nodes cannot have comments");
      }
      if (identity.isCollection(key) || !identity.isNode(key) && typeof key === "object") {
        const msg = "With simple keys, collection cannot be used as a key value";
        throw new Error(msg);
      }
    }
    let explicitKey = !simpleKeys && (!key || keyComment && value == null && !ctx.inFlow || identity.isCollection(key) || (identity.isScalar(key) ? key.type === Scalar.Scalar.BLOCK_FOLDED || key.type === Scalar.Scalar.BLOCK_LITERAL : typeof key === "object"));
    ctx = Object.assign({}, ctx, {
      allNullValues: false,
      implicitKey: !explicitKey && (simpleKeys || !allNullValues),
      indent: indent + indentStep
    });
    let keyCommentDone = false;
    let chompKeep = false;
    let str = stringify.stringify(key, ctx, () => keyCommentDone = true, () => chompKeep = true);
    if (!explicitKey && !ctx.inFlow && str.length > 1024) {
      if (simpleKeys)
        throw new Error("With simple keys, single line scalar must not span more than 1024 characters");
      explicitKey = true;
    }
    if (ctx.inFlow) {
      if (allNullValues || value == null) {
        if (keyCommentDone && onComment)
          onComment();
        return str === "" ? "?" : explicitKey ? `? ${str}` : str;
      }
    } else if (allNullValues && !simpleKeys || value == null && explicitKey) {
      str = `? ${str}`;
      if (keyComment && !keyCommentDone) {
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      } else if (chompKeep && onChompKeep)
        onChompKeep();
      return str;
    }
    if (keyCommentDone)
      keyComment = null;
    if (explicitKey) {
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
      str = `? ${str}
${indent}:`;
    } else {
      str = `${str}:`;
      if (keyComment)
        str += stringifyComment.lineComment(str, ctx.indent, commentString(keyComment));
    }
    let vsb, vcb, valueComment;
    if (identity.isNode(value)) {
      vsb = !!value.spaceBefore;
      vcb = value.commentBefore;
      valueComment = value.comment;
    } else {
      vsb = false;
      vcb = null;
      valueComment = null;
      if (value && typeof value === "object")
        value = doc.createNode(value);
    }
    ctx.implicitKey = false;
    if (!explicitKey && !keyComment && identity.isScalar(value))
      ctx.indentAtStart = str.length + 1;
    chompKeep = false;
    if (!indentSeq && indentStep.length >= 2 && !ctx.inFlow && !explicitKey && identity.isSeq(value) && !value.flow && !value.tag && !value.anchor) {
      ctx.indent = ctx.indent.substring(2);
    }
    let valueCommentDone = false;
    const valueStr = stringify.stringify(value, ctx, () => valueCommentDone = true, () => chompKeep = true);
    let ws = " ";
    if (keyComment || vsb || vcb) {
      ws = vsb ? `
` : "";
      if (vcb) {
        const cs = commentString(vcb);
        ws += `
${stringifyComment.indentComment(cs, ctx.indent)}`;
      }
      if (valueStr === "" && !ctx.inFlow) {
        if (ws === `
` && valueComment)
          ws = `

`;
      } else {
        ws += `
${ctx.indent}`;
      }
    } else if (!explicitKey && identity.isCollection(value)) {
      const vs0 = valueStr[0];
      const nl0 = valueStr.indexOf(`
`);
      const hasNewline = nl0 !== -1;
      const flow = ctx.inFlow ?? value.flow ?? value.items.length === 0;
      if (hasNewline || !flow) {
        let hasPropsLine = false;
        if (hasNewline && (vs0 === "&" || vs0 === "!")) {
          let sp0 = valueStr.indexOf(" ");
          if (vs0 === "&" && sp0 !== -1 && sp0 < nl0 && valueStr[sp0 + 1] === "!") {
            sp0 = valueStr.indexOf(" ", sp0 + 1);
          }
          if (sp0 === -1 || nl0 < sp0)
            hasPropsLine = true;
        }
        if (!hasPropsLine)
          ws = `
${ctx.indent}`;
      }
    } else if (valueStr === "" || valueStr[0] === `
`) {
      ws = "";
    }
    str += ws + valueStr;
    if (ctx.inFlow) {
      if (valueCommentDone && onComment)
        onComment();
    } else if (valueComment && !valueCommentDone) {
      str += stringifyComment.lineComment(str, ctx.indent, commentString(valueComment));
    } else if (chompKeep && onChompKeep) {
      onChompKeep();
    }
    return str;
  }
  exports.stringifyPair = stringifyPair;
});

var require_log = __commonJS(function(exports) {
  var node_process = __require("process");
  function debug(logLevel, ...messages) {
    if (logLevel === "debug")
      console.log(...messages);
  }
  function warn(logLevel, warning) {
    if (logLevel === "debug" || logLevel === "warn") {
      if (typeof node_process.emitWarning === "function")
        node_process.emitWarning(warning);
      else
        console.warn(warning);
    }
  }
  exports.debug = debug;
  exports.warn = warn;
});

var require_merge = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var MERGE_KEY = "<<";
  var merge = {
    identify: (value) => value === MERGE_KEY || typeof value === "symbol" && value.description === MERGE_KEY,
    default: "key",
    tag: "tag:yaml.org,2002:merge",
    test: /^<<$/,
    resolve: () => Object.assign(new Scalar.Scalar(Symbol(MERGE_KEY)), {
      addToJSMap: addMergeToJSMap
    }),
    stringify: () => MERGE_KEY
  };
  var isMergeKey = (ctx, key) => (merge.identify(key) || identity.isScalar(key) && (!key.type || key.type === Scalar.Scalar.PLAIN) && merge.identify(key.value)) && ctx?.doc.schema.tags.some((tag) => tag.tag === merge.tag && tag.default);
  function addMergeToJSMap(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (identity.isSeq(source))
      for (const it of source.items)
        mergeValue(ctx, map, it);
    else if (Array.isArray(source))
      for (const it of source)
        mergeValue(ctx, map, it);
    else
      mergeValue(ctx, map, source);
  }
  function mergeValue(ctx, map, value) {
    const source = resolveAliasValue(ctx, value);
    if (!identity.isMap(source))
      throw new Error("Merge sources must be maps or map aliases");
    const srcMap = source.toJSON(null, ctx, Map);
    for (const [key, value] of srcMap) {
      if (map instanceof Map) {
        if (!map.has(key))
          map.set(key, value);
      } else if (map instanceof Set) {
        map.add(key);
      } else if (!Object.prototype.hasOwnProperty.call(map, key)) {
        Object.defineProperty(map, key, {
          value,
          writable: true,
          enumerable: true,
          configurable: true
        });
      }
    }
    return map;
  }
  function resolveAliasValue(ctx, value) {
    return ctx && identity.isAlias(value) ? value.resolve(ctx.doc, ctx) : value;
  }
  exports.addMergeToJSMap = addMergeToJSMap;
  exports.isMergeKey = isMergeKey;
  exports.merge = merge;
});

var require_addPairToJSMap = __commonJS(function(exports) {
  var log = require_log();
  var merge = require_merge();
  var stringify = require_stringify();
  var identity = require_identity();
  var toJS = require_toJS();
  function addPairToJSMap(ctx, map, { key, value }) {
    if (identity.isNode(key) && key.addToJSMap)
      key.addToJSMap(ctx, map, value);
    else if (merge.isMergeKey(ctx, key))
      merge.addMergeToJSMap(ctx, map, value);
    else {
      const jsKey = toJS.toJS(key, "", ctx);
      if (map instanceof Map) {
        map.set(jsKey, toJS.toJS(value, jsKey, ctx));
      } else if (map instanceof Set) {
        map.add(jsKey);
      } else {
        const stringKey = stringifyKey(key, jsKey, ctx);
        const jsValue = toJS.toJS(value, stringKey, ctx);
        if (stringKey in map)
          Object.defineProperty(map, stringKey, {
            value: jsValue,
            writable: true,
            enumerable: true,
            configurable: true
          });
        else
          map[stringKey] = jsValue;
      }
    }
    return map;
  }
  function stringifyKey(key, jsKey, ctx) {
    if (jsKey === null)
      return "";
    if (typeof jsKey !== "object")
      return String(jsKey);
    if (identity.isNode(key) && ctx?.doc) {
      const strCtx = stringify.createStringifyContext(ctx.doc, {});
      strCtx.anchors = new Set;
      for (const node of ctx.anchors.keys())
        strCtx.anchors.add(node.anchor);
      strCtx.inFlow = true;
      strCtx.inStringifyKey = true;
      const strKey = key.toString(strCtx);
      if (!ctx.mapKeyWarned) {
        let jsonStr = JSON.stringify(strKey);
        if (jsonStr.length > 40)
          jsonStr = jsonStr.substring(0, 36) + '..."';
        log.warn(ctx.doc.options.logLevel, `Keys with collection values will be stringified due to JS Object restrictions: ${jsonStr}. Set mapAsMap: true to use object keys.`);
        ctx.mapKeyWarned = true;
      }
      return strKey;
    }
    return JSON.stringify(jsKey);
  }
  exports.addPairToJSMap = addPairToJSMap;
});

var require_Pair = __commonJS(function(exports) {
  var createNode = require_createNode();
  var stringifyPair = require_stringifyPair();
  var addPairToJSMap = require_addPairToJSMap();
  var identity = require_identity();
  function createPair(key, value, ctx) {
    const k = createNode.createNode(key, undefined, ctx);
    const v = createNode.createNode(value, undefined, ctx);
    return new Pair(k, v);
  }

  class Pair {
    constructor(key, value = null) {
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.PAIR });
      this.key = key;
      this.value = value;
    }
    clone(schema) {
      let { key, value } = this;
      if (identity.isNode(key))
        key = key.clone(schema);
      if (identity.isNode(value))
        value = value.clone(schema);
      return new Pair(key, value);
    }
    toJSON(_, ctx) {
      const pair = ctx?.mapAsMap ? new Map : {};
      return addPairToJSMap.addPairToJSMap(ctx, pair, this);
    }
    toString(ctx, onComment, onChompKeep) {
      return ctx?.doc ? stringifyPair.stringifyPair(this, ctx, onComment, onChompKeep) : JSON.stringify(this);
    }
  }
  exports.Pair = Pair;
  exports.createPair = createPair;
});

var require_stringifyCollection = __commonJS(function(exports) {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyCollection(collection, ctx, options) {
    const flow = ctx.inFlow ?? collection.flow;
    const stringify = flow ? stringifyFlowCollection : stringifyBlockCollection;
    return stringify(collection, ctx, options);
  }
  function stringifyBlockCollection({ comment, items }, ctx, { blockItemPrefix, flowChars, itemIndent, onChompKeep, onComment }) {
    const { indent, options: { commentString } } = ctx;
    const itemCtx = Object.assign({}, ctx, { indent: itemIndent, type: null });
    let chompKeep = false;
    const lines = [];
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (identity.isNode(item)) {
        if (!chompKeep && item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, chompKeep);
        if (item.comment)
          comment = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (!chompKeep && ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, chompKeep);
        }
      }
      chompKeep = false;
      let str = stringify.stringify(item, itemCtx, () => comment = null, () => chompKeep = true);
      if (comment)
        str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
      if (chompKeep && comment)
        chompKeep = false;
      lines.push(blockItemPrefix + str);
    }
    let str;
    if (lines.length === 0) {
      str = flowChars.start + flowChars.end;
    } else {
      str = lines[0];
      for (let i = 1;i < lines.length; ++i) {
        const line = lines[i];
        str += line ? `
${indent}${line}` : `
`;
      }
    }
    if (comment) {
      str += `
` + stringifyComment.indentComment(commentString(comment), indent);
      if (onComment)
        onComment();
    } else if (chompKeep && onChompKeep)
      onChompKeep();
    return str;
  }
  function stringifyFlowCollection({ items }, ctx, { flowChars, itemIndent }) {
    const { indent, indentStep, flowCollectionPadding: fcPadding, options: { commentString } } = ctx;
    itemIndent += indentStep;
    const itemCtx = Object.assign({}, ctx, {
      indent: itemIndent,
      inFlow: true,
      type: null
    });
    let reqNewline = false;
    let linesAtValue = 0;
    const lines = [];
    for (let i = 0;i < items.length; ++i) {
      const item = items[i];
      let comment = null;
      if (identity.isNode(item)) {
        if (item.spaceBefore)
          lines.push("");
        addCommentBefore(ctx, lines, item.commentBefore, false);
        if (item.comment)
          comment = item.comment;
      } else if (identity.isPair(item)) {
        const ik = identity.isNode(item.key) ? item.key : null;
        if (ik) {
          if (ik.spaceBefore)
            lines.push("");
          addCommentBefore(ctx, lines, ik.commentBefore, false);
          if (ik.comment)
            reqNewline = true;
        }
        const iv = identity.isNode(item.value) ? item.value : null;
        if (iv) {
          if (iv.comment)
            comment = iv.comment;
          if (iv.commentBefore)
            reqNewline = true;
        } else if (item.value == null && ik?.comment) {
          comment = ik.comment;
        }
      }
      if (comment)
        reqNewline = true;
      let str = stringify.stringify(item, itemCtx, () => comment = null);
      reqNewline || (reqNewline = lines.length > linesAtValue || str.includes(`
`));
      if (i < items.length - 1) {
        str += ",";
      } else if (ctx.options.trailingComma) {
        if (ctx.options.lineWidth > 0) {
          reqNewline || (reqNewline = lines.reduce((sum, line) => sum + line.length + 2, 2) + (str.length + 2) > ctx.options.lineWidth);
        }
        if (reqNewline) {
          str += ",";
        }
      }
      if (comment)
        str += stringifyComment.lineComment(str, itemIndent, commentString(comment));
      lines.push(str);
      linesAtValue = lines.length;
    }
    const { start, end } = flowChars;
    if (lines.length === 0) {
      return start + end;
    } else {
      if (!reqNewline) {
        const len = lines.reduce((sum, line) => sum + line.length + 2, 2);
        reqNewline = ctx.options.lineWidth > 0 && len > ctx.options.lineWidth;
      }
      if (reqNewline) {
        let str = start;
        for (const line of lines)
          str += line ? `
${indentStep}${indent}${line}` : `
`;
        return `${str}
${indent}${end}`;
      } else {
        return `${start}${fcPadding}${lines.join(" ")}${fcPadding}${end}`;
      }
    }
  }
  function addCommentBefore({ indent, options: { commentString } }, lines, comment, chompKeep) {
    if (comment && chompKeep)
      comment = comment.replace(/^\n+/, "");
    if (comment) {
      const ic = stringifyComment.indentComment(commentString(comment), indent);
      lines.push(ic.trimStart());
    }
  }
  exports.stringifyCollection = stringifyCollection;
});

var require_YAMLMap = __commonJS(function(exports) {
  var stringifyCollection = require_stringifyCollection();
  var addPairToJSMap = require_addPairToJSMap();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  function findPair(items, key) {
    const k = identity.isScalar(key) ? key.value : key;
    for (const it of items) {
      if (identity.isPair(it)) {
        if (it.key === key || it.key === k)
          return it;
        if (identity.isScalar(it.key) && it.key.value === k)
          return it;
      }
    }
    return;
  }

  class YAMLMap extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:map";
    }
    constructor(schema) {
      super(identity.MAP, schema);
      this.items = [];
    }
    static from(schema, obj, ctx) {
      const { keepUndefined, replacer } = ctx;
      const map = new this(schema);
      const add = (key, value) => {
        if (typeof replacer === "function")
          value = replacer.call(obj, key, value);
        else if (Array.isArray(replacer) && !replacer.includes(key))
          return;
        if (value !== undefined || keepUndefined)
          map.items.push(Pair.createPair(key, value, ctx));
      };
      if (obj instanceof Map) {
        for (const [key, value] of obj)
          add(key, value);
      } else if (obj && typeof obj === "object") {
        for (const key of Object.keys(obj))
          add(key, obj[key]);
      }
      if (typeof schema.sortMapEntries === "function") {
        map.items.sort(schema.sortMapEntries);
      }
      return map;
    }
    add(pair, overwrite) {
      let _pair;
      if (identity.isPair(pair))
        _pair = pair;
      else if (!pair || typeof pair !== "object" || !("key" in pair)) {
        _pair = new Pair.Pair(pair, pair?.value);
      } else
        _pair = new Pair.Pair(pair.key, pair.value);
      const prev = findPair(this.items, _pair.key);
      const sortEntries = this.schema?.sortMapEntries;
      if (prev) {
        if (!overwrite)
          throw new Error(`Key ${_pair.key} already set`);
        if (identity.isScalar(prev.value) && Scalar.isScalarValue(_pair.value))
          prev.value.value = _pair.value;
        else
          prev.value = _pair.value;
      } else if (sortEntries) {
        const i = this.items.findIndex((item) => sortEntries(_pair, item) < 0);
        if (i === -1)
          this.items.push(_pair);
        else
          this.items.splice(i, 0, _pair);
      } else {
        this.items.push(_pair);
      }
    }
    delete(key) {
      const it = findPair(this.items, key);
      if (!it)
        return false;
      const del = this.items.splice(this.items.indexOf(it), 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const it = findPair(this.items, key);
      const node = it?.value;
      return (!keepScalar && identity.isScalar(node) ? node.value : node) ?? undefined;
    }
    has(key) {
      return !!findPair(this.items, key);
    }
    set(key, value) {
      this.add(new Pair.Pair(key, value), true);
    }
    toJSON(_, ctx, Type) {
      const map = Type ? new Type : ctx?.mapAsMap ? new Map : {};
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const item of this.items)
        addPairToJSMap.addPairToJSMap(ctx, map, item);
      return map;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      for (const item of this.items) {
        if (!identity.isPair(item))
          throw new Error(`Map items must all be pairs; found ${JSON.stringify(item)} instead`);
      }
      if (!ctx.allNullValues && this.hasAllNullValues(false))
        ctx = Object.assign({}, ctx, { allNullValues: true });
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "",
        flowChars: { start: "{", end: "}" },
        itemIndent: ctx.indent || "",
        onChompKeep,
        onComment
      });
    }
  }
  exports.YAMLMap = YAMLMap;
  exports.findPair = findPair;
});

var require_map = __commonJS(function(exports) {
  var identity = require_identity();
  var YAMLMap = require_YAMLMap();
  var map = {
    collection: "map",
    default: true,
    nodeClass: YAMLMap.YAMLMap,
    tag: "tag:yaml.org,2002:map",
    resolve(map, onError) {
      if (!identity.isMap(map))
        onError("Expected a mapping for this tag");
      return map;
    },
    createNode: (schema, obj, ctx) => YAMLMap.YAMLMap.from(schema, obj, ctx)
  };
  exports.map = map;
});

var require_YAMLSeq = __commonJS(function(exports) {
  var createNode = require_createNode();
  var stringifyCollection = require_stringifyCollection();
  var Collection = require_Collection();
  var identity = require_identity();
  var Scalar = require_Scalar();
  var toJS = require_toJS();

  class YAMLSeq extends Collection.Collection {
    static get tagName() {
      return "tag:yaml.org,2002:seq";
    }
    constructor(schema) {
      super(identity.SEQ, schema);
      this.items = [];
    }
    add(value) {
      this.items.push(value);
    }
    delete(key) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return false;
      const del = this.items.splice(idx, 1);
      return del.length > 0;
    }
    get(key, keepScalar) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        return;
      const it = this.items[idx];
      return !keepScalar && identity.isScalar(it) ? it.value : it;
    }
    has(key) {
      const idx = asItemIndex(key);
      return typeof idx === "number" && idx < this.items.length;
    }
    set(key, value) {
      const idx = asItemIndex(key);
      if (typeof idx !== "number")
        throw new Error(`Expected a valid index, not ${key}.`);
      const prev = this.items[idx];
      if (identity.isScalar(prev) && Scalar.isScalarValue(value))
        prev.value = value;
      else
        this.items[idx] = value;
    }
    toJSON(_, ctx) {
      const seq = [];
      if (ctx?.onCreate)
        ctx.onCreate(seq);
      let i = 0;
      for (const item of this.items)
        seq.push(toJS.toJS(item, String(i++), ctx));
      return seq;
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      return stringifyCollection.stringifyCollection(this, ctx, {
        blockItemPrefix: "- ",
        flowChars: { start: "[", end: "]" },
        itemIndent: (ctx.indent || "") + "  ",
        onChompKeep,
        onComment
      });
    }
    static from(schema, obj, ctx) {
      const { replacer } = ctx;
      const seq = new this(schema);
      if (obj && Symbol.iterator in Object(obj)) {
        let i = 0;
        for (let it of obj) {
          if (typeof replacer === "function") {
            const key = obj instanceof Set ? it : String(i++);
            it = replacer.call(obj, key, it);
          }
          seq.items.push(createNode.createNode(it, undefined, ctx));
        }
      }
      return seq;
    }
  }
  function asItemIndex(key) {
    let idx = identity.isScalar(key) ? key.value : key;
    if (idx && typeof idx === "string")
      idx = Number(idx);
    return typeof idx === "number" && Number.isInteger(idx) && idx >= 0 ? idx : null;
  }
  exports.YAMLSeq = YAMLSeq;
});

var require_seq = __commonJS(function(exports) {
  var identity = require_identity();
  var YAMLSeq = require_YAMLSeq();
  var seq = {
    collection: "seq",
    default: true,
    nodeClass: YAMLSeq.YAMLSeq,
    tag: "tag:yaml.org,2002:seq",
    resolve(seq, onError) {
      if (!identity.isSeq(seq))
        onError("Expected a sequence for this tag");
      return seq;
    },
    createNode: (schema, obj, ctx) => YAMLSeq.YAMLSeq.from(schema, obj, ctx)
  };
  exports.seq = seq;
});

var require_string = __commonJS(function(exports) {
  var stringifyString = require_stringifyString();
  var string = {
    identify: (value) => typeof value === "string",
    default: true,
    tag: "tag:yaml.org,2002:str",
    resolve: (str) => str,
    stringify(item, ctx, onComment, onChompKeep) {
      ctx = Object.assign({ actualString: true }, ctx);
      return stringifyString.stringifyString(item, ctx, onComment, onChompKeep);
    }
  };
  exports.string = string;
});

var require_null = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var nullTag = {
    identify: (value) => value == null,
    createNode: () => new Scalar.Scalar(null),
    default: true,
    tag: "tag:yaml.org,2002:null",
    test: /^(?:~|[Nn]ull|NULL)?$/,
    resolve: () => new Scalar.Scalar(null),
    stringify: ({ source }, ctx) => typeof source === "string" && nullTag.test.test(source) ? source : ctx.options.nullStr
  };
  exports.nullTag = nullTag;
});

var require_bool = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var boolTag = {
    identify: (value) => typeof value === "boolean",
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:[Tt]rue|TRUE|[Ff]alse|FALSE)$/,
    resolve: (str) => new Scalar.Scalar(str[0] === "t" || str[0] === "T"),
    stringify({ source, value }, ctx) {
      if (source && boolTag.test.test(source)) {
        const sv = source[0] === "t" || source[0] === "T";
        if (value === sv)
          return source;
      }
      return value ? ctx.options.trueStr : ctx.options.falseStr;
    }
  };
  exports.boolTag = boolTag;
});

var require_stringifyNumber = __commonJS(function(exports) {
  function stringifyNumber({ format, minFractionDigits, tag, value }) {
    if (typeof value === "bigint")
      return String(value);
    const num = typeof value === "number" ? value : Number(value);
    if (!isFinite(num))
      return isNaN(num) ? ".nan" : num < 0 ? "-.inf" : ".inf";
    let n = Object.is(value, -0) ? "-0" : JSON.stringify(value);
    if (!format && minFractionDigits && (!tag || tag === "tag:yaml.org,2002:float") && /^-?\d/.test(n) && !n.includes("e")) {
      let i = n.indexOf(".");
      if (i < 0) {
        i = n.length;
        n += ".";
      }
      let d = minFractionDigits - (n.length - i - 1);
      while (d-- > 0)
        n += "0";
    }
    return n;
  }
  exports.stringifyNumber = stringifyNumber;
});

var require_float = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:\.[0-9]+|[0-9]+\.[0-9]*)$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str));
      const dot = str.indexOf(".");
      if (dot !== -1 && str[str.length - 1] === "0")
        node.minFractionDigits = str.length - dot - 1;
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports.float = float;
  exports.floatExp = floatExp;
  exports.floatNaN = floatNaN;
});

var require_int = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  var intResolve = (str, offset, radix, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str.substring(offset), radix);
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value) && value >= 0)
      return prefix + value.toString(radix);
    return stringifyNumber.stringifyNumber(node);
  }
  var intOct = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^0o[0-7]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 8, opt),
    stringify: (node) => intStringify(node, 8, "0o")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber.stringifyNumber
  };
  var intHex = {
    identify: (value) => intIdentify(value) && value >= 0,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^0x[0-9a-fA-F]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };
  exports.int = int;
  exports.intHex = intHex;
  exports.intOct = intOct;
});

var require_schema = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.boolTag,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float
  ];
  exports.schema = schema;
});

var require_schema2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var map = require_map();
  var seq = require_seq();
  function intIdentify(value) {
    return typeof value === "bigint" || Number.isInteger(value);
  }
  var stringifyJSON = ({ value }) => JSON.stringify(value);
  var jsonScalars = [
    {
      identify: (value) => typeof value === "string",
      default: true,
      tag: "tag:yaml.org,2002:str",
      resolve: (str) => str,
      stringify: stringifyJSON
    },
    {
      identify: (value) => value == null,
      createNode: () => new Scalar.Scalar(null),
      default: true,
      tag: "tag:yaml.org,2002:null",
      test: /^null$/,
      resolve: () => null,
      stringify: stringifyJSON
    },
    {
      identify: (value) => typeof value === "boolean",
      default: true,
      tag: "tag:yaml.org,2002:bool",
      test: /^true$|^false$/,
      resolve: (str) => str === "true",
      stringify: stringifyJSON
    },
    {
      identify: intIdentify,
      default: true,
      tag: "tag:yaml.org,2002:int",
      test: /^-?(?:0|[1-9][0-9]*)$/,
      resolve: (str, _onError, { intAsBigInt }) => intAsBigInt ? BigInt(str) : parseInt(str, 10),
      stringify: ({ value }) => intIdentify(value) ? value.toString() : JSON.stringify(value)
    },
    {
      identify: (value) => typeof value === "number",
      default: true,
      tag: "tag:yaml.org,2002:float",
      test: /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]*)?(?:[eE][-+]?[0-9]+)?$/,
      resolve: (str) => parseFloat(str),
      stringify: stringifyJSON
    }
  ];
  var jsonError = {
    default: true,
    tag: "",
    test: /^/,
    resolve(str, onError) {
      onError(`Unresolved plain scalar ${JSON.stringify(str)}`);
      return str;
    }
  };
  var schema = [map.map, seq.seq].concat(jsonScalars, jsonError);
  exports.schema = schema;
});

var require_binary = __commonJS(function(exports) {
  var node_buffer = __require("buffer");
  var Scalar = require_Scalar();
  var stringifyString = require_stringifyString();
  var binary = {
    identify: (value) => value instanceof Uint8Array,
    default: false,
    tag: "tag:yaml.org,2002:binary",
    resolve(src, onError) {
      if (typeof node_buffer.Buffer === "function") {
        return node_buffer.Buffer.from(src, "base64");
      } else if (typeof atob === "function") {
        const str = atob(src.replace(/[\n\r]/g, ""));
        const buffer = new Uint8Array(str.length);
        for (let i = 0;i < str.length; ++i)
          buffer[i] = str.charCodeAt(i);
        return buffer;
      } else {
        onError("This environment does not support reading binary tags; either Buffer or atob is required");
        return src;
      }
    },
    stringify({ comment, type, value }, ctx, onComment, onChompKeep) {
      if (!value)
        return "";
      const buf = value;
      let str;
      if (typeof node_buffer.Buffer === "function") {
        str = buf instanceof node_buffer.Buffer ? buf.toString("base64") : node_buffer.Buffer.from(buf.buffer).toString("base64");
      } else if (typeof btoa === "function") {
        let s = "";
        for (let i = 0;i < buf.length; ++i)
          s += String.fromCharCode(buf[i]);
        str = btoa(s);
      } else {
        throw new Error("This environment does not support writing binary tags; either Buffer or btoa is required");
      }
      type ?? (type = Scalar.Scalar.BLOCK_LITERAL);
      if (type !== Scalar.Scalar.QUOTE_DOUBLE) {
        const lineWidth = Math.max(ctx.options.lineWidth - ctx.indent.length, ctx.options.minContentWidth);
        const n = Math.ceil(str.length / lineWidth);
        const lines = new Array(n);
        for (let i = 0, o = 0;i < n; ++i, o += lineWidth) {
          lines[i] = str.substr(o, lineWidth);
        }
        str = lines.join(type === Scalar.Scalar.BLOCK_LITERAL ? `
` : " ");
      }
      return stringifyString.stringifyString({ comment, type, value: str }, ctx, onComment, onChompKeep);
    }
  };
  exports.binary = binary;
});

var require_pairs = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var Scalar = require_Scalar();
  var YAMLSeq = require_YAMLSeq();
  function resolvePairs(seq, onError) {
    if (identity.isSeq(seq)) {
      for (let i = 0;i < seq.items.length; ++i) {
        let item = seq.items[i];
        if (identity.isPair(item))
          continue;
        else if (identity.isMap(item)) {
          if (item.items.length > 1)
            onError("Each pair must have its own sequence indicator");
          const pair = item.items[0] || new Pair.Pair(new Scalar.Scalar(null));
          if (item.commentBefore)
            pair.key.commentBefore = pair.key.commentBefore ? `${item.commentBefore}
${pair.key.commentBefore}` : item.commentBefore;
          if (item.comment) {
            const cn = pair.value ?? pair.key;
            cn.comment = cn.comment ? `${item.comment}
${cn.comment}` : item.comment;
          }
          item = pair;
        }
        seq.items[i] = identity.isPair(item) ? item : new Pair.Pair(item);
      }
    } else
      onError("Expected a sequence for this tag");
    return seq;
  }
  function createPairs(schema, iterable, ctx) {
    const { replacer } = ctx;
    const pairs = new YAMLSeq.YAMLSeq(schema);
    pairs.tag = "tag:yaml.org,2002:pairs";
    let i = 0;
    if (iterable && Symbol.iterator in Object(iterable))
      for (let it of iterable) {
        if (typeof replacer === "function")
          it = replacer.call(iterable, String(i++), it);
        let key, value;
        if (Array.isArray(it)) {
          if (it.length === 2) {
            key = it[0];
            value = it[1];
          } else
            throw new TypeError(`Expected [key, value] tuple: ${it}`);
        } else if (it && it instanceof Object) {
          const keys = Object.keys(it);
          if (keys.length === 1) {
            key = keys[0];
            value = it[key];
          } else {
            throw new TypeError(`Expected tuple with one key, not ${keys.length} keys`);
          }
        } else {
          key = it;
        }
        pairs.items.push(Pair.createPair(key, value, ctx));
      }
    return pairs;
  }
  var pairs = {
    collection: "seq",
    default: false,
    tag: "tag:yaml.org,2002:pairs",
    resolve: resolvePairs,
    createNode: createPairs
  };
  exports.createPairs = createPairs;
  exports.pairs = pairs;
  exports.resolvePairs = resolvePairs;
});

var require_omap = __commonJS(function(exports) {
  var identity = require_identity();
  var toJS = require_toJS();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var pairs = require_pairs();

  class YAMLOMap extends YAMLSeq.YAMLSeq {
    constructor() {
      super();
      this.add = YAMLMap.YAMLMap.prototype.add.bind(this);
      this.delete = YAMLMap.YAMLMap.prototype.delete.bind(this);
      this.get = YAMLMap.YAMLMap.prototype.get.bind(this);
      this.has = YAMLMap.YAMLMap.prototype.has.bind(this);
      this.set = YAMLMap.YAMLMap.prototype.set.bind(this);
      this.tag = YAMLOMap.tag;
    }
    toJSON(_, ctx) {
      if (!ctx)
        return super.toJSON(_);
      const map = new Map;
      if (ctx?.onCreate)
        ctx.onCreate(map);
      for (const pair of this.items) {
        let key, value;
        if (identity.isPair(pair)) {
          key = toJS.toJS(pair.key, "", ctx);
          value = toJS.toJS(pair.value, key, ctx);
        } else {
          key = toJS.toJS(pair, "", ctx);
        }
        if (map.has(key))
          throw new Error("Ordered maps must not include duplicate keys");
        map.set(key, value);
      }
      return map;
    }
    static from(schema, iterable, ctx) {
      const pairs$1 = pairs.createPairs(schema, iterable, ctx);
      const omap = new this;
      omap.items = pairs$1.items;
      return omap;
    }
  }
  YAMLOMap.tag = "tag:yaml.org,2002:omap";
  var omap = {
    collection: "seq",
    identify: (value) => value instanceof Map,
    nodeClass: YAMLOMap,
    default: false,
    tag: "tag:yaml.org,2002:omap",
    resolve(seq, onError) {
      const pairs$1 = pairs.resolvePairs(seq, onError);
      const seenKeys = [];
      for (const { key } of pairs$1.items) {
        if (identity.isScalar(key)) {
          if (seenKeys.includes(key.value)) {
            onError(`Ordered maps must not include duplicate keys: ${key.value}`);
          } else {
            seenKeys.push(key.value);
          }
        }
      }
      return Object.assign(new YAMLOMap, pairs$1);
    },
    createNode: (schema, iterable, ctx) => YAMLOMap.from(schema, iterable, ctx)
  };
  exports.YAMLOMap = YAMLOMap;
  exports.omap = omap;
});

var require_bool2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  function boolStringify({ value, source }, ctx) {
    const boolObj = value ? trueTag : falseTag;
    if (source && boolObj.test.test(source))
      return source;
    return value ? ctx.options.trueStr : ctx.options.falseStr;
  }
  var trueTag = {
    identify: (value) => value === true,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:Y|y|[Yy]es|YES|[Tt]rue|TRUE|[Oo]n|ON)$/,
    resolve: () => new Scalar.Scalar(true),
    stringify: boolStringify
  };
  var falseTag = {
    identify: (value) => value === false,
    default: true,
    tag: "tag:yaml.org,2002:bool",
    test: /^(?:N|n|[Nn]o|NO|[Ff]alse|FALSE|[Oo]ff|OFF)$/,
    resolve: () => new Scalar.Scalar(false),
    stringify: boolStringify
  };
  exports.falseTag = falseTag;
  exports.trueTag = trueTag;
});

var require_float2 = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var stringifyNumber = require_stringifyNumber();
  var floatNaN = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/,
    resolve: (str) => str.slice(-3).toLowerCase() === "nan" ? NaN : str[0] === "-" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY,
    stringify: stringifyNumber.stringifyNumber
  };
  var floatExp = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "EXP",
    test: /^[-+]?(?:[0-9][0-9_]*)?(?:\.[0-9_]*)?[eE][-+]?[0-9]+$/,
    resolve: (str) => parseFloat(str.replace(/_/g, "")),
    stringify(node) {
      const num = Number(node.value);
      return isFinite(num) ? num.toExponential() : stringifyNumber.stringifyNumber(node);
    }
  };
  var float = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    test: /^[-+]?(?:[0-9][0-9_]*)?\.[0-9_]*$/,
    resolve(str) {
      const node = new Scalar.Scalar(parseFloat(str.replace(/_/g, "")));
      const dot = str.indexOf(".");
      if (dot !== -1) {
        const f = str.substring(dot + 1).replace(/_/g, "");
        if (f[f.length - 1] === "0")
          node.minFractionDigits = f.length;
      }
      return node;
    },
    stringify: stringifyNumber.stringifyNumber
  };
  exports.float = float;
  exports.floatExp = floatExp;
  exports.floatNaN = floatNaN;
});

var require_int2 = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  var intIdentify = (value) => typeof value === "bigint" || Number.isInteger(value);
  function intResolve(str, offset, radix, { intAsBigInt }) {
    const sign = str[0];
    if (sign === "-" || sign === "+")
      offset += 1;
    str = str.substring(offset).replace(/_/g, "");
    if (intAsBigInt) {
      switch (radix) {
        case 2:
          str = `0b${str}`;
          break;
        case 8:
          str = `0o${str}`;
          break;
        case 16:
          str = `0x${str}`;
          break;
      }
      const n = BigInt(str);
      return sign === "-" ? BigInt(-1) * n : n;
    }
    const n = parseInt(str, radix);
    return sign === "-" ? -1 * n : n;
  }
  function intStringify(node, radix, prefix) {
    const { value } = node;
    if (intIdentify(value)) {
      const str = value.toString(radix);
      return value < 0 ? "-" + prefix + str.substr(1) : prefix + str;
    }
    return stringifyNumber.stringifyNumber(node);
  }
  var intBin = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "BIN",
    test: /^[-+]?0b[0-1_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 2, opt),
    stringify: (node) => intStringify(node, 2, "0b")
  };
  var intOct = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "OCT",
    test: /^[-+]?0[0-7_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 1, 8, opt),
    stringify: (node) => intStringify(node, 8, "0")
  };
  var int = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    test: /^[-+]?[0-9][0-9_]*$/,
    resolve: (str, _onError, opt) => intResolve(str, 0, 10, opt),
    stringify: stringifyNumber.stringifyNumber
  };
  var intHex = {
    identify: intIdentify,
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "HEX",
    test: /^[-+]?0x[0-9a-fA-F_]+$/,
    resolve: (str, _onError, opt) => intResolve(str, 2, 16, opt),
    stringify: (node) => intStringify(node, 16, "0x")
  };
  exports.int = int;
  exports.intBin = intBin;
  exports.intHex = intHex;
  exports.intOct = intOct;
});

var require_set = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();

  class YAMLSet extends YAMLMap.YAMLMap {
    constructor(schema) {
      super(schema);
      this.tag = YAMLSet.tag;
    }
    add(key) {
      let pair;
      if (identity.isPair(key))
        pair = key;
      else if (key && typeof key === "object" && "key" in key && "value" in key && key.value === null)
        pair = new Pair.Pair(key.key, null);
      else
        pair = new Pair.Pair(key, null);
      const prev = YAMLMap.findPair(this.items, pair.key);
      if (!prev)
        this.items.push(pair);
    }
    get(key, keepPair) {
      const pair = YAMLMap.findPair(this.items, key);
      return !keepPair && identity.isPair(pair) ? identity.isScalar(pair.key) ? pair.key.value : pair.key : pair;
    }
    set(key, value) {
      if (typeof value !== "boolean")
        throw new Error(`Expected boolean value for set(key, value) in a YAML set, not ${typeof value}`);
      const prev = YAMLMap.findPair(this.items, key);
      if (prev && !value) {
        this.items.splice(this.items.indexOf(prev), 1);
      } else if (!prev && value) {
        this.items.push(new Pair.Pair(key));
      }
    }
    toJSON(_, ctx) {
      return super.toJSON(_, ctx, Set);
    }
    toString(ctx, onComment, onChompKeep) {
      if (!ctx)
        return JSON.stringify(this);
      if (this.hasAllNullValues(true))
        return super.toString(Object.assign({}, ctx, { allNullValues: true }), onComment, onChompKeep);
      else
        throw new Error("Set items must all have null values");
    }
    static from(schema, iterable, ctx) {
      const { replacer } = ctx;
      const set = new this(schema);
      if (iterable && Symbol.iterator in Object(iterable))
        for (let value of iterable) {
          if (typeof replacer === "function")
            value = replacer.call(iterable, value, value);
          set.items.push(Pair.createPair(value, null, ctx));
        }
      return set;
    }
  }
  YAMLSet.tag = "tag:yaml.org,2002:set";
  var set = {
    collection: "map",
    identify: (value) => value instanceof Set,
    nodeClass: YAMLSet,
    default: false,
    tag: "tag:yaml.org,2002:set",
    createNode: (schema, iterable, ctx) => YAMLSet.from(schema, iterable, ctx),
    resolve(map, onError) {
      if (identity.isMap(map)) {
        if (map.hasAllNullValues(true))
          return Object.assign(new YAMLSet, map);
        else
          onError("Set items must all have null values");
      } else
        onError("Expected a mapping for this tag");
      return map;
    }
  };
  exports.YAMLSet = YAMLSet;
  exports.set = set;
});

var require_timestamp = __commonJS(function(exports) {
  var stringifyNumber = require_stringifyNumber();
  function parseSexagesimal(str, asBigInt) {
    const sign = str[0];
    const parts = sign === "-" || sign === "+" ? str.substring(1) : str;
    const num = (n) => asBigInt ? BigInt(n) : Number(n);
    const res = parts.replace(/_/g, "").split(":").reduce((res, p) => res * num(60) + num(p), num(0));
    return sign === "-" ? num(-1) * res : res;
  }
  function stringifySexagesimal(node) {
    let { value } = node;
    let num = (n) => n;
    if (typeof value === "bigint")
      num = (n) => BigInt(n);
    else if (isNaN(value) || !isFinite(value))
      return stringifyNumber.stringifyNumber(node);
    let sign = "";
    if (value < 0) {
      sign = "-";
      value *= num(-1);
    }
    const _60 = num(60);
    const parts = [value % _60];
    if (value < 60) {
      parts.unshift(0);
    } else {
      value = (value - parts[0]) / _60;
      parts.unshift(value % _60);
      if (value >= 60) {
        value = (value - parts[0]) / _60;
        parts.unshift(value);
      }
    }
    return sign + parts.map((n) => String(n).padStart(2, "0")).join(":").replace(/000000\d*$/, "");
  }
  var intTime = {
    identify: (value) => typeof value === "bigint" || Number.isInteger(value),
    default: true,
    tag: "tag:yaml.org,2002:int",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+$/,
    resolve: (str, _onError, { intAsBigInt }) => parseSexagesimal(str, intAsBigInt),
    stringify: stringifySexagesimal
  };
  var floatTime = {
    identify: (value) => typeof value === "number",
    default: true,
    tag: "tag:yaml.org,2002:float",
    format: "TIME",
    test: /^[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\.[0-9_]*$/,
    resolve: (str) => parseSexagesimal(str, false),
    stringify: stringifySexagesimal
  };
  var timestamp = {
    identify: (value) => value instanceof Date,
    default: true,
    tag: "tag:yaml.org,2002:timestamp",
    test: RegExp("^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})" + "(?:" + "(?:t|T|[ \\t]+)" + "([0-9]{1,2}):([0-9]{1,2}):([0-9]{1,2}(\\.[0-9]+)?)" + "(?:[ \\t]*(Z|[-+][012]?[0-9](?::[0-9]{2})?))?" + ")?$"),
    resolve(str) {
      const match = str.match(timestamp.test);
      if (!match)
        throw new Error("!!timestamp expects a date, starting with yyyy-mm-dd");
      const [, year, month, day, hour, minute, second] = match.map(Number);
      const millisec = match[7] ? Number((match[7] + "00").substr(1, 3)) : 0;
      let date = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0, millisec);
      const tz = match[8];
      if (tz && tz !== "Z") {
        let d = parseSexagesimal(tz, false);
        if (Math.abs(d) < 30)
          d *= 60;
        date -= 60000 * d;
      }
      return new Date(date);
    },
    stringify: ({ value }) => value?.toISOString().replace(/(T00:00:00)?\.000Z$/, "") ?? ""
  };
  exports.floatTime = floatTime;
  exports.intTime = intTime;
  exports.timestamp = timestamp;
});

var require_schema3 = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var binary = require_binary();
  var bool = require_bool2();
  var float = require_float2();
  var int = require_int2();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var set = require_set();
  var timestamp = require_timestamp();
  var schema = [
    map.map,
    seq.seq,
    string.string,
    _null.nullTag,
    bool.trueTag,
    bool.falseTag,
    int.intBin,
    int.intOct,
    int.int,
    int.intHex,
    float.floatNaN,
    float.floatExp,
    float.float,
    binary.binary,
    merge.merge,
    omap.omap,
    pairs.pairs,
    set.set,
    timestamp.intTime,
    timestamp.floatTime,
    timestamp.timestamp
  ];
  exports.schema = schema;
});

var require_tags = __commonJS(function(exports) {
  var map = require_map();
  var _null = require_null();
  var seq = require_seq();
  var string = require_string();
  var bool = require_bool();
  var float = require_float();
  var int = require_int();
  var schema = require_schema();
  var schema$1 = require_schema2();
  var binary = require_binary();
  var merge = require_merge();
  var omap = require_omap();
  var pairs = require_pairs();
  var schema$2 = require_schema3();
  var set = require_set();
  var timestamp = require_timestamp();
  var schemas = new Map([
    ["core", schema.schema],
    ["failsafe", [map.map, seq.seq, string.string]],
    ["json", schema$1.schema],
    ["yaml11", schema$2.schema],
    ["yaml-1.1", schema$2.schema]
  ]);
  var tagsByName = {
    binary: binary.binary,
    bool: bool.boolTag,
    float: float.float,
    floatExp: float.floatExp,
    floatNaN: float.floatNaN,
    floatTime: timestamp.floatTime,
    int: int.int,
    intHex: int.intHex,
    intOct: int.intOct,
    intTime: timestamp.intTime,
    map: map.map,
    merge: merge.merge,
    null: _null.nullTag,
    omap: omap.omap,
    pairs: pairs.pairs,
    seq: seq.seq,
    set: set.set,
    timestamp: timestamp.timestamp
  };
  var coreKnownTags = {
    "tag:yaml.org,2002:binary": binary.binary,
    "tag:yaml.org,2002:merge": merge.merge,
    "tag:yaml.org,2002:omap": omap.omap,
    "tag:yaml.org,2002:pairs": pairs.pairs,
    "tag:yaml.org,2002:set": set.set,
    "tag:yaml.org,2002:timestamp": timestamp.timestamp
  };
  function getTags(customTags, schemaName, addMergeTag) {
    const schemaTags = schemas.get(schemaName);
    if (schemaTags && !customTags) {
      return addMergeTag && !schemaTags.includes(merge.merge) ? schemaTags.concat(merge.merge) : schemaTags.slice();
    }
    let tags = schemaTags;
    if (!tags) {
      if (Array.isArray(customTags))
        tags = [];
      else {
        const keys = Array.from(schemas.keys()).filter((key) => key !== "yaml11").map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown schema "${schemaName}"; use one of ${keys} or define customTags array`);
      }
    }
    if (Array.isArray(customTags)) {
      for (const tag of customTags)
        tags = tags.concat(tag);
    } else if (typeof customTags === "function") {
      tags = customTags(tags.slice());
    }
    if (addMergeTag)
      tags = tags.concat(merge.merge);
    return tags.reduce((tags, tag) => {
      const tagObj = typeof tag === "string" ? tagsByName[tag] : tag;
      if (!tagObj) {
        const tagName = JSON.stringify(tag);
        const keys = Object.keys(tagsByName).map((key) => JSON.stringify(key)).join(", ");
        throw new Error(`Unknown custom tag ${tagName}; use one of ${keys}`);
      }
      if (!tags.includes(tagObj))
        tags.push(tagObj);
      return tags;
    }, []);
  }
  exports.coreKnownTags = coreKnownTags;
  exports.getTags = getTags;
});

var require_Schema = __commonJS(function(exports) {
  var identity = require_identity();
  var map = require_map();
  var seq = require_seq();
  var string = require_string();
  var tags = require_tags();
  var sortMapEntriesByKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;

  class Schema {
    constructor({ compat, customTags, merge, resolveKnownTags, schema, sortMapEntries, toStringDefaults }) {
      this.compat = Array.isArray(compat) ? tags.getTags(compat, "compat") : compat ? tags.getTags(null, compat) : null;
      this.name = typeof schema === "string" && schema || "core";
      this.knownTags = resolveKnownTags ? tags.coreKnownTags : {};
      this.tags = tags.getTags(customTags, this.name, merge);
      this.toStringOptions = toStringDefaults ?? null;
      Object.defineProperty(this, identity.MAP, { value: map.map });
      Object.defineProperty(this, identity.SCALAR, { value: string.string });
      Object.defineProperty(this, identity.SEQ, { value: seq.seq });
      this.sortMapEntries = typeof sortMapEntries === "function" ? sortMapEntries : sortMapEntries === true ? sortMapEntriesByKey : null;
    }
    clone() {
      const copy = Object.create(Schema.prototype, Object.getOwnPropertyDescriptors(this));
      copy.tags = this.tags.slice();
      return copy;
    }
  }
  exports.Schema = Schema;
});

var require_stringifyDocument = __commonJS(function(exports) {
  var identity = require_identity();
  var stringify = require_stringify();
  var stringifyComment = require_stringifyComment();
  function stringifyDocument(doc, options) {
    const lines = [];
    let hasDirectives = options.directives === true;
    if (options.directives !== false && doc.directives) {
      const dir = doc.directives.toString(doc);
      if (dir) {
        lines.push(dir);
        hasDirectives = true;
      } else if (doc.directives.docStart)
        hasDirectives = true;
    }
    if (hasDirectives)
      lines.push("---");
    const ctx = stringify.createStringifyContext(doc, options);
    const { commentString } = ctx.options;
    if (doc.commentBefore) {
      if (lines.length !== 1)
        lines.unshift("");
      const cs = commentString(doc.commentBefore);
      lines.unshift(stringifyComment.indentComment(cs, ""));
    }
    let chompKeep = false;
    let contentComment = null;
    if (doc.contents) {
      if (identity.isNode(doc.contents)) {
        if (doc.contents.spaceBefore && hasDirectives)
          lines.push("");
        if (doc.contents.commentBefore) {
          const cs = commentString(doc.contents.commentBefore);
          lines.push(stringifyComment.indentComment(cs, ""));
        }
        ctx.forceBlockIndent = !!doc.comment;
        contentComment = doc.contents.comment;
      }
      const onChompKeep = contentComment ? undefined : () => chompKeep = true;
      let body = stringify.stringify(doc.contents, ctx, () => contentComment = null, onChompKeep);
      if (contentComment)
        body += stringifyComment.lineComment(body, "", commentString(contentComment));
      if ((body[0] === "|" || body[0] === ">") && lines[lines.length - 1] === "---") {
        lines[lines.length - 1] = `--- ${body}`;
      } else
        lines.push(body);
    } else {
      lines.push(stringify.stringify(doc.contents, ctx));
    }
    if (doc.directives?.docEnd) {
      if (doc.comment) {
        const cs = commentString(doc.comment);
        if (cs.includes(`
`)) {
          lines.push("...");
          lines.push(stringifyComment.indentComment(cs, ""));
        } else {
          lines.push(`... ${cs}`);
        }
      } else {
        lines.push("...");
      }
    } else {
      let dc = doc.comment;
      if (dc && chompKeep)
        dc = dc.replace(/^\n+/, "");
      if (dc) {
        if ((!chompKeep || contentComment) && lines[lines.length - 1] !== "")
          lines.push("");
        lines.push(stringifyComment.indentComment(commentString(dc), ""));
      }
    }
    return lines.join(`
`) + `
`;
  }
  exports.stringifyDocument = stringifyDocument;
});

var require_Document = __commonJS(function(exports) {
  var Alias = require_Alias();
  var Collection = require_Collection();
  var identity = require_identity();
  var Pair = require_Pair();
  var toJS = require_toJS();
  var Schema = require_Schema();
  var stringifyDocument = require_stringifyDocument();
  var anchors = require_anchors();
  var applyReviver = require_applyReviver();
  var createNode = require_createNode();
  var directives = require_directives();

  class Document {
    constructor(value, replacer, options) {
      this.commentBefore = null;
      this.comment = null;
      this.errors = [];
      this.warnings = [];
      Object.defineProperty(this, identity.NODE_TYPE, { value: identity.DOC });
      let _replacer = null;
      if (typeof replacer === "function" || Array.isArray(replacer)) {
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
      }
      const opt = Object.assign({
        intAsBigInt: false,
        keepSourceTokens: false,
        logLevel: "warn",
        prettyErrors: true,
        strict: true,
        stringKeys: false,
        uniqueKeys: true,
        version: "1.2"
      }, options);
      this.options = opt;
      let { version } = opt;
      if (options?._directives) {
        this.directives = options._directives.atDocument();
        if (this.directives.yaml.explicit)
          version = this.directives.yaml.version;
      } else
        this.directives = new directives.Directives({ version });
      this.setSchema(version, options);
      this.contents = value === undefined ? null : this.createNode(value, _replacer, options);
    }
    clone() {
      const copy = Object.create(Document.prototype, {
        [identity.NODE_TYPE]: { value: identity.DOC }
      });
      copy.commentBefore = this.commentBefore;
      copy.comment = this.comment;
      copy.errors = this.errors.slice();
      copy.warnings = this.warnings.slice();
      copy.options = Object.assign({}, this.options);
      if (this.directives)
        copy.directives = this.directives.clone();
      copy.schema = this.schema.clone();
      copy.contents = identity.isNode(this.contents) ? this.contents.clone(copy.schema) : this.contents;
      if (this.range)
        copy.range = this.range.slice();
      return copy;
    }
    add(value) {
      if (assertCollection(this.contents))
        this.contents.add(value);
    }
    addIn(path, value) {
      if (assertCollection(this.contents))
        this.contents.addIn(path, value);
    }
    createAlias(node, name) {
      if (!node.anchor) {
        const prev = anchors.anchorNames(this);
        node.anchor = !name || prev.has(name) ? anchors.findNewAnchor(name || "a", prev) : name;
      }
      return new Alias.Alias(node.anchor);
    }
    createNode(value, replacer, options) {
      let _replacer = undefined;
      if (typeof replacer === "function") {
        value = replacer.call({ "": value }, "", value);
        _replacer = replacer;
      } else if (Array.isArray(replacer)) {
        const keyToStr = (v) => typeof v === "number" || v instanceof String || v instanceof Number;
        const asStr = replacer.filter(keyToStr).map(String);
        if (asStr.length > 0)
          replacer = replacer.concat(asStr);
        _replacer = replacer;
      } else if (options === undefined && replacer) {
        options = replacer;
        replacer = undefined;
      }
      const { aliasDuplicateObjects, anchorPrefix, flow, keepUndefined, onTagObj, tag } = options ?? {};
      const { onAnchor, setAnchors, sourceObjects } = anchors.createNodeAnchors(this, anchorPrefix || "a");
      const ctx = {
        aliasDuplicateObjects: aliasDuplicateObjects ?? true,
        keepUndefined: keepUndefined ?? false,
        onAnchor,
        onTagObj,
        replacer: _replacer,
        schema: this.schema,
        sourceObjects
      };
      const node = createNode.createNode(value, tag, ctx);
      if (flow && identity.isCollection(node))
        node.flow = true;
      setAnchors();
      return node;
    }
    createPair(key, value, options = {}) {
      const k = this.createNode(key, null, options);
      const v = this.createNode(value, null, options);
      return new Pair.Pair(k, v);
    }
    delete(key) {
      return assertCollection(this.contents) ? this.contents.delete(key) : false;
    }
    deleteIn(path) {
      if (Collection.isEmptyPath(path)) {
        if (this.contents == null)
          return false;
        this.contents = null;
        return true;
      }
      return assertCollection(this.contents) ? this.contents.deleteIn(path) : false;
    }
    get(key, keepScalar) {
      return identity.isCollection(this.contents) ? this.contents.get(key, keepScalar) : undefined;
    }
    getIn(path, keepScalar) {
      if (Collection.isEmptyPath(path))
        return !keepScalar && identity.isScalar(this.contents) ? this.contents.value : this.contents;
      return identity.isCollection(this.contents) ? this.contents.getIn(path, keepScalar) : undefined;
    }
    has(key) {
      return identity.isCollection(this.contents) ? this.contents.has(key) : false;
    }
    hasIn(path) {
      if (Collection.isEmptyPath(path))
        return this.contents !== undefined;
      return identity.isCollection(this.contents) ? this.contents.hasIn(path) : false;
    }
    set(key, value) {
      if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, [key], value);
      } else if (assertCollection(this.contents)) {
        this.contents.set(key, value);
      }
    }
    setIn(path, value) {
      if (Collection.isEmptyPath(path)) {
        this.contents = value;
      } else if (this.contents == null) {
        this.contents = Collection.collectionFromPath(this.schema, Array.from(path), value);
      } else if (assertCollection(this.contents)) {
        this.contents.setIn(path, value);
      }
    }
    setSchema(version, options = {}) {
      if (typeof version === "number")
        version = String(version);
      let opt;
      switch (version) {
        case "1.1":
          if (this.directives)
            this.directives.yaml.version = "1.1";
          else
            this.directives = new directives.Directives({ version: "1.1" });
          opt = { resolveKnownTags: false, schema: "yaml-1.1" };
          break;
        case "1.2":
        case "next":
          if (this.directives)
            this.directives.yaml.version = version;
          else
            this.directives = new directives.Directives({ version });
          opt = { resolveKnownTags: true, schema: "core" };
          break;
        case null:
          if (this.directives)
            delete this.directives;
          opt = null;
          break;
        default: {
          const sv = JSON.stringify(version);
          throw new Error(`Expected '1.1', '1.2' or null as first argument, but found: ${sv}`);
        }
      }
      if (options.schema instanceof Object)
        this.schema = options.schema;
      else if (opt)
        this.schema = new Schema.Schema(Object.assign(opt, options));
      else
        throw new Error(`With a null YAML version, the { schema: Schema } option is required`);
    }
    toJS({ json, jsonArg, mapAsMap, maxAliasCount, onAnchor, reviver } = {}) {
      const ctx = {
        anchors: new Map,
        doc: this,
        keep: !json,
        mapAsMap: mapAsMap === true,
        mapKeyWarned: false,
        maxAliasCount: typeof maxAliasCount === "number" ? maxAliasCount : 100
      };
      const res = toJS.toJS(this.contents, jsonArg ?? "", ctx);
      if (typeof onAnchor === "function")
        for (const { count, res } of ctx.anchors.values())
          onAnchor(res, count);
      return typeof reviver === "function" ? applyReviver.applyReviver(reviver, { "": res }, "", res) : res;
    }
    toJSON(jsonArg, onAnchor) {
      return this.toJS({ json: true, jsonArg, mapAsMap: false, onAnchor });
    }
    toString(options = {}) {
      if (this.errors.length > 0)
        throw new Error("Document with errors cannot be stringified");
      if ("indent" in options && (!Number.isInteger(options.indent) || Number(options.indent) <= 0)) {
        const s = JSON.stringify(options.indent);
        throw new Error(`"indent" option must be a positive integer, not ${s}`);
      }
      return stringifyDocument.stringifyDocument(this, options);
    }
  }
  function assertCollection(contents) {
    if (identity.isCollection(contents))
      return true;
    throw new Error("Expected a YAML collection as document contents");
  }
  exports.Document = Document;
});

var require_errors = __commonJS(function(exports) {
  class YAMLError extends Error {
    constructor(name, pos, code, message) {
      super();
      this.name = name;
      this.code = code;
      this.message = message;
      this.pos = pos;
    }
  }

  class YAMLParseError extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLParseError", pos, code, message);
    }
  }

  class YAMLWarning extends YAMLError {
    constructor(pos, code, message) {
      super("YAMLWarning", pos, code, message);
    }
  }
  var prettifyError = (src, lc) => (error) => {
    if (error.pos[0] === -1)
      return;
    error.linePos = error.pos.map((pos) => lc.linePos(pos));
    const { line, col } = error.linePos[0];
    error.message += ` at line ${line}, column ${col}`;
    let ci = col - 1;
    let lineStr = src.substring(lc.lineStarts[line - 1], lc.lineStarts[line]).replace(/[\n\r]+$/, "");
    if (ci >= 60 && lineStr.length > 80) {
      const trimStart = Math.min(ci - 39, lineStr.length - 79);
      lineStr = "\u2026" + lineStr.substring(trimStart);
      ci -= trimStart - 1;
    }
    if (lineStr.length > 80)
      lineStr = lineStr.substring(0, 79) + "\u2026";
    if (line > 1 && /^ *$/.test(lineStr.substring(0, ci))) {
      let prev = src.substring(lc.lineStarts[line - 2], lc.lineStarts[line - 1]);
      if (prev.length > 80)
        prev = prev.substring(0, 79) + `\u2026
`;
      lineStr = prev + lineStr;
    }
    if (/[^ ]/.test(lineStr)) {
      let count = 1;
      const end = error.linePos[1];
      if (end?.line === line && end.col > col) {
        count = Math.max(1, Math.min(end.col - col, 80 - ci));
      }
      const pointer = " ".repeat(ci) + "^".repeat(count);
      error.message += `:

${lineStr}
${pointer}
`;
    }
  };
  exports.YAMLError = YAMLError;
  exports.YAMLParseError = YAMLParseError;
  exports.YAMLWarning = YAMLWarning;
  exports.prettifyError = prettifyError;
});

var require_resolve_props = __commonJS(function(exports) {
  function resolveProps(tokens, { flow, indicator, next, offset, onError, parentIndent, startOnNewline }) {
    let spaceBefore = false;
    let atNewline = startOnNewline;
    let hasSpace = startOnNewline;
    let comment = "";
    let commentSep = "";
    let hasNewline = false;
    let reqSpace = false;
    let tab = null;
    let anchor = null;
    let tag = null;
    let newlineAfterProp = null;
    let comma = null;
    let found = null;
    let start = null;
    for (const token of tokens) {
      if (reqSpace) {
        if (token.type !== "space" && token.type !== "newline" && token.type !== "comma")
          onError(token.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
        reqSpace = false;
      }
      if (tab) {
        if (atNewline && token.type !== "comment" && token.type !== "newline") {
          onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
        }
        tab = null;
      }
      switch (token.type) {
        case "space":
          if (!flow && (indicator !== "doc-start" || next?.type !== "flow-collection") && token.source.includes("\t")) {
            tab = token;
          }
          hasSpace = true;
          break;
        case "comment": {
          if (!hasSpace)
            onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
          const cb = token.source.substring(1) || " ";
          if (!comment)
            comment = cb;
          else
            comment += commentSep + cb;
          commentSep = "";
          atNewline = false;
          break;
        }
        case "newline":
          if (atNewline) {
            if (comment)
              comment += token.source;
            else if (!found || indicator !== "seq-item-ind")
              spaceBefore = true;
          } else
            commentSep += token.source;
          atNewline = true;
          hasNewline = true;
          if (anchor || tag)
            newlineAfterProp = token;
          hasSpace = true;
          break;
        case "anchor":
          if (anchor)
            onError(token, "MULTIPLE_ANCHORS", "A node can have at most one anchor");
          if (token.source.endsWith(":"))
            onError(token.offset + token.source.length - 1, "BAD_ALIAS", "Anchor ending in : is ambiguous", true);
          anchor = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        case "tag": {
          if (tag)
            onError(token, "MULTIPLE_TAGS", "A node can have at most one tag");
          tag = token;
          start ?? (start = token.offset);
          atNewline = false;
          hasSpace = false;
          reqSpace = true;
          break;
        }
        case indicator:
          if (anchor || tag)
            onError(token, "BAD_PROP_ORDER", `Anchors and tags must be after the ${token.source} indicator`);
          if (found)
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.source} in ${flow ?? "collection"}`);
          found = token;
          atNewline = indicator === "seq-item-ind" || indicator === "explicit-key-ind";
          hasSpace = false;
          break;
        case "comma":
          if (flow) {
            if (comma)
              onError(token, "UNEXPECTED_TOKEN", `Unexpected , in ${flow}`);
            comma = token;
            atNewline = false;
            hasSpace = false;
            break;
          }
        default:
          onError(token, "UNEXPECTED_TOKEN", `Unexpected ${token.type} token`);
          atNewline = false;
          hasSpace = false;
      }
    }
    const last = tokens[tokens.length - 1];
    const end = last ? last.offset + last.source.length : offset;
    if (reqSpace && next && next.type !== "space" && next.type !== "newline" && next.type !== "comma" && (next.type !== "scalar" || next.source !== "")) {
      onError(next.offset, "MISSING_CHAR", "Tags and anchors must be separated from the next token by white space");
    }
    if (tab && (atNewline && tab.indent <= parentIndent || next?.type === "block-map" || next?.type === "block-seq"))
      onError(tab, "TAB_AS_INDENT", "Tabs are not allowed as indentation");
    return {
      comma,
      found,
      spaceBefore,
      comment,
      hasNewline,
      anchor,
      tag,
      newlineAfterProp,
      end,
      start: start ?? end
    };
  }
  exports.resolveProps = resolveProps;
});

var require_util_contains_newline = __commonJS(function(exports) {
  function containsNewline(key) {
    if (!key)
      return null;
    switch (key.type) {
      case "alias":
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        if (key.source.includes(`
`))
          return true;
        if (key.end) {
          for (const st of key.end)
            if (st.type === "newline")
              return true;
        }
        return false;
      case "flow-collection":
        for (const it of key.items) {
          for (const st of it.start)
            if (st.type === "newline")
              return true;
          if (it.sep) {
            for (const st of it.sep)
              if (st.type === "newline")
                return true;
          }
          if (containsNewline(it.key) || containsNewline(it.value))
            return true;
        }
        return false;
      default:
        return true;
    }
  }
  exports.containsNewline = containsNewline;
});

var require_util_flow_indent_check = __commonJS(function(exports) {
  var utilContainsNewline = require_util_contains_newline();
  function flowIndentCheck(indent, fc, onError) {
    if (fc?.type === "flow-collection") {
      const end = fc.end[0];
      if (end.indent === indent && (end.source === "]" || end.source === "}") && utilContainsNewline.containsNewline(fc)) {
        const msg = "Flow end indicator should be more indented than parent";
        onError(end, "BAD_INDENT", msg, true);
      }
    }
  }
  exports.flowIndentCheck = flowIndentCheck;
});

var require_util_map_includes = __commonJS(function(exports) {
  var identity = require_identity();
  function mapIncludes(ctx, items, search) {
    const { uniqueKeys } = ctx.options;
    if (uniqueKeys === false)
      return false;
    const isEqual = typeof uniqueKeys === "function" ? uniqueKeys : (a, b) => a === b || identity.isScalar(a) && identity.isScalar(b) && a.value === b.value;
    return items.some((pair) => isEqual(pair.key, search));
  }
  exports.mapIncludes = mapIncludes;
});

var require_resolve_block_map = __commonJS(function(exports) {
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  var utilMapIncludes = require_util_map_includes();
  var startColMsg = "All mapping items must start at the same column";
  function resolveBlockMap({ composeNode, composeEmptyNode }, ctx, bm, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLMap.YAMLMap;
    const map = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    let offset = bm.offset;
    let commentEnd = null;
    for (const collItem of bm.items) {
      const { start, key, sep, value } = collItem;
      const keyProps = resolveProps.resolveProps(start, {
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: bm.indent,
        startOnNewline: true
      });
      const implicitKey = !keyProps.found;
      if (implicitKey) {
        if (key) {
          if (key.type === "block-seq")
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "A block sequence may not be used as an implicit map key");
          else if ("indent" in key && key.indent !== bm.indent)
            onError(offset, "BAD_INDENT", startColMsg);
        }
        if (!keyProps.anchor && !keyProps.tag && !sep) {
          commentEnd = keyProps.end;
          if (keyProps.comment) {
            if (map.comment)
              map.comment += `
` + keyProps.comment;
            else
              map.comment = keyProps.comment;
          }
          continue;
        }
        if (keyProps.newlineAfterProp || utilContainsNewline.containsNewline(key)) {
          onError(key ?? start[start.length - 1], "MULTILINE_IMPLICIT_KEY", "Implicit keys need to be on a single line");
        }
      } else if (keyProps.found?.indent !== bm.indent) {
        onError(offset, "BAD_INDENT", startColMsg);
      }
      ctx.atKey = true;
      const keyStart = keyProps.end;
      const keyNode = key ? composeNode(ctx, key, keyProps, onError) : composeEmptyNode(ctx, keyStart, start, null, keyProps, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bm.indent, key, onError);
      ctx.atKey = false;
      if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
        onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
      const valueProps = resolveProps.resolveProps(sep ?? [], {
        indicator: "map-value-ind",
        next: value,
        offset: keyNode.range[2],
        onError,
        parentIndent: bm.indent,
        startOnNewline: !key || key.type === "block-scalar"
      });
      offset = valueProps.end;
      if (valueProps.found) {
        if (implicitKey) {
          if (value?.type === "block-map" && !valueProps.hasNewline)
            onError(offset, "BLOCK_AS_IMPLICIT_KEY", "Nested mappings are not allowed in compact mappings");
          if (ctx.options.strict && keyProps.start < valueProps.found.offset - 1024)
            onError(keyNode.range, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit block mapping key");
        }
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : composeEmptyNode(ctx, offset, sep, null, valueProps, onError);
        if (ctx.schema.compat)
          utilFlowIndentCheck.flowIndentCheck(bm.indent, value, onError);
        offset = valueNode.range[2];
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      } else {
        if (implicitKey)
          onError(keyNode.range, "MISSING_CHAR", "Implicit map keys need to be followed by map values");
        if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        map.items.push(pair);
      }
    }
    if (commentEnd && commentEnd < offset)
      onError(commentEnd, "IMPOSSIBLE", "Map comment with trailing content");
    map.range = [bm.offset, offset, commentEnd ?? offset];
    return map;
  }
  exports.resolveBlockMap = resolveBlockMap;
});

var require_resolve_block_seq = __commonJS(function(exports) {
  var YAMLSeq = require_YAMLSeq();
  var resolveProps = require_resolve_props();
  var utilFlowIndentCheck = require_util_flow_indent_check();
  function resolveBlockSeq({ composeNode, composeEmptyNode }, ctx, bs, onError, tag) {
    const NodeClass = tag?.nodeClass ?? YAMLSeq.YAMLSeq;
    const seq = new NodeClass(ctx.schema);
    if (ctx.atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = bs.offset;
    let commentEnd = null;
    for (const { start, value } of bs.items) {
      const props = resolveProps.resolveProps(start, {
        indicator: "seq-item-ind",
        next: value,
        offset,
        onError,
        parentIndent: bs.indent,
        startOnNewline: true
      });
      if (!props.found) {
        if (props.anchor || props.tag || value) {
          if (value?.type === "block-seq")
            onError(props.end, "BAD_INDENT", "All sequence items must start at the same column");
          else
            onError(offset, "MISSING_CHAR", "Sequence item without - indicator");
        } else {
          commentEnd = props.end;
          if (props.comment)
            seq.comment = props.comment;
          continue;
        }
      }
      const node = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, start, null, props, onError);
      if (ctx.schema.compat)
        utilFlowIndentCheck.flowIndentCheck(bs.indent, value, onError);
      offset = node.range[2];
      seq.items.push(node);
    }
    seq.range = [bs.offset, offset, commentEnd ?? offset];
    return seq;
  }
  exports.resolveBlockSeq = resolveBlockSeq;
});

var require_resolve_end = __commonJS(function(exports) {
  function resolveEnd(end, offset, reqSpace, onError) {
    let comment = "";
    if (end) {
      let hasSpace = false;
      let sep = "";
      for (const token of end) {
        const { source, type } = token;
        switch (type) {
          case "space":
            hasSpace = true;
            break;
          case "comment": {
            if (reqSpace && !hasSpace)
              onError(token, "MISSING_CHAR", "Comments must be separated from other tokens by white space characters");
            const cb = source.substring(1) || " ";
            if (!comment)
              comment = cb;
            else
              comment += sep + cb;
            sep = "";
            break;
          }
          case "newline":
            if (comment)
              sep += source;
            hasSpace = true;
            break;
          default:
            onError(token, "UNEXPECTED_TOKEN", `Unexpected ${type} at node end`);
        }
        offset += source.length;
      }
    }
    return { comment, offset };
  }
  exports.resolveEnd = resolveEnd;
});

var require_resolve_flow_collection = __commonJS(function(exports) {
  var identity = require_identity();
  var Pair = require_Pair();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  var utilContainsNewline = require_util_contains_newline();
  var utilMapIncludes = require_util_map_includes();
  var blockMsg = "Block collections are not allowed within flow collections";
  var isBlock = (token) => token && (token.type === "block-map" || token.type === "block-seq");
  function resolveFlowCollection({ composeNode, composeEmptyNode }, ctx, fc, onError, tag) {
    const isMap = fc.start.source === "{";
    const fcName = isMap ? "flow map" : "flow sequence";
    const NodeClass = tag?.nodeClass ?? (isMap ? YAMLMap.YAMLMap : YAMLSeq.YAMLSeq);
    const coll = new NodeClass(ctx.schema);
    coll.flow = true;
    const atRoot = ctx.atRoot;
    if (atRoot)
      ctx.atRoot = false;
    if (ctx.atKey)
      ctx.atKey = false;
    let offset = fc.offset + fc.start.source.length;
    for (let i = 0;i < fc.items.length; ++i) {
      const collItem = fc.items[i];
      const { start, key, sep, value } = collItem;
      const props = resolveProps.resolveProps(start, {
        flow: fcName,
        indicator: "explicit-key-ind",
        next: key ?? sep?.[0],
        offset,
        onError,
        parentIndent: fc.indent,
        startOnNewline: false
      });
      if (!props.found) {
        if (!props.anchor && !props.tag && !sep && !value) {
          if (i === 0 && props.comma)
            onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
          else if (i < fc.items.length - 1)
            onError(props.start, "UNEXPECTED_TOKEN", `Unexpected empty item in ${fcName}`);
          if (props.comment) {
            if (coll.comment)
              coll.comment += `
` + props.comment;
            else
              coll.comment = props.comment;
          }
          offset = props.end;
          continue;
        }
        if (!isMap && ctx.options.strict && utilContainsNewline.containsNewline(key))
          onError(key, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
      }
      if (i === 0) {
        if (props.comma)
          onError(props.comma, "UNEXPECTED_TOKEN", `Unexpected , in ${fcName}`);
      } else {
        if (!props.comma)
          onError(props.start, "MISSING_CHAR", `Missing , between ${fcName} items`);
        if (props.comment) {
          let prevItemComment = "";
          loop:
            for (const st of start) {
              switch (st.type) {
                case "comma":
                case "space":
                  break;
                case "comment":
                  prevItemComment = st.source.substring(1);
                  break loop;
                default:
                  break loop;
              }
            }
          if (prevItemComment) {
            let prev = coll.items[coll.items.length - 1];
            if (identity.isPair(prev))
              prev = prev.value ?? prev.key;
            if (prev.comment)
              prev.comment += `
` + prevItemComment;
            else
              prev.comment = prevItemComment;
            props.comment = props.comment.substring(prevItemComment.length + 1);
          }
        }
      }
      if (!isMap && !sep && !props.found) {
        const valueNode = value ? composeNode(ctx, value, props, onError) : composeEmptyNode(ctx, props.end, sep, null, props, onError);
        coll.items.push(valueNode);
        offset = valueNode.range[2];
        if (isBlock(value))
          onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
      } else {
        ctx.atKey = true;
        const keyStart = props.end;
        const keyNode = key ? composeNode(ctx, key, props, onError) : composeEmptyNode(ctx, keyStart, start, null, props, onError);
        if (isBlock(key))
          onError(keyNode.range, "BLOCK_IN_FLOW", blockMsg);
        ctx.atKey = false;
        const valueProps = resolveProps.resolveProps(sep ?? [], {
          flow: fcName,
          indicator: "map-value-ind",
          next: value,
          offset: keyNode.range[2],
          onError,
          parentIndent: fc.indent,
          startOnNewline: false
        });
        if (valueProps.found) {
          if (!isMap && !props.found && ctx.options.strict) {
            if (sep)
              for (const st of sep) {
                if (st === valueProps.found)
                  break;
                if (st.type === "newline") {
                  onError(st, "MULTILINE_IMPLICIT_KEY", "Implicit keys of flow sequence pairs need to be on a single line");
                  break;
                }
              }
            if (props.start < valueProps.found.offset - 1024)
              onError(valueProps.found, "KEY_OVER_1024_CHARS", "The : indicator must be at most 1024 chars after the start of an implicit flow sequence key");
          }
        } else if (value) {
          if ("source" in value && value.source?.[0] === ":")
            onError(value, "MISSING_CHAR", `Missing space after : in ${fcName}`);
          else
            onError(valueProps.start, "MISSING_CHAR", `Missing , or : between ${fcName} items`);
        }
        const valueNode = value ? composeNode(ctx, value, valueProps, onError) : valueProps.found ? composeEmptyNode(ctx, valueProps.end, sep, null, valueProps, onError) : null;
        if (valueNode) {
          if (isBlock(value))
            onError(valueNode.range, "BLOCK_IN_FLOW", blockMsg);
        } else if (valueProps.comment) {
          if (keyNode.comment)
            keyNode.comment += `
` + valueProps.comment;
          else
            keyNode.comment = valueProps.comment;
        }
        const pair = new Pair.Pair(keyNode, valueNode);
        if (ctx.options.keepSourceTokens)
          pair.srcToken = collItem;
        if (isMap) {
          const map = coll;
          if (utilMapIncludes.mapIncludes(ctx, map.items, keyNode))
            onError(keyStart, "DUPLICATE_KEY", "Map keys must be unique");
          map.items.push(pair);
        } else {
          const map = new YAMLMap.YAMLMap(ctx.schema);
          map.flow = true;
          map.items.push(pair);
          const endRange = (valueNode ?? keyNode).range;
          map.range = [keyNode.range[0], endRange[1], endRange[2]];
          coll.items.push(map);
        }
        offset = valueNode ? valueNode.range[2] : valueProps.end;
      }
    }
    const expectedEnd = isMap ? "}" : "]";
    const [ce, ...ee] = fc.end;
    let cePos = offset;
    if (ce?.source === expectedEnd)
      cePos = ce.offset + ce.source.length;
    else {
      const name = fcName[0].toUpperCase() + fcName.substring(1);
      const msg = atRoot ? `${name} must end with a ${expectedEnd}` : `${name} in block collection must be sufficiently indented and end with a ${expectedEnd}`;
      onError(offset, atRoot ? "MISSING_CHAR" : "BAD_INDENT", msg);
      if (ce && ce.source.length !== 1)
        ee.unshift(ce);
    }
    if (ee.length > 0) {
      const end = resolveEnd.resolveEnd(ee, cePos, ctx.options.strict, onError);
      if (end.comment) {
        if (coll.comment)
          coll.comment += `
` + end.comment;
        else
          coll.comment = end.comment;
      }
      coll.range = [fc.offset, cePos, end.offset];
    } else {
      coll.range = [fc.offset, cePos, cePos];
    }
    return coll;
  }
  exports.resolveFlowCollection = resolveFlowCollection;
});

var require_compose_collection = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var YAMLMap = require_YAMLMap();
  var YAMLSeq = require_YAMLSeq();
  var resolveBlockMap = require_resolve_block_map();
  var resolveBlockSeq = require_resolve_block_seq();
  var resolveFlowCollection = require_resolve_flow_collection();
  function resolveCollection(CN, ctx, token, onError, tagName, tag) {
    const coll = token.type === "block-map" ? resolveBlockMap.resolveBlockMap(CN, ctx, token, onError, tag) : token.type === "block-seq" ? resolveBlockSeq.resolveBlockSeq(CN, ctx, token, onError, tag) : resolveFlowCollection.resolveFlowCollection(CN, ctx, token, onError, tag);
    const Coll = coll.constructor;
    if (tagName === "!" || tagName === Coll.tagName) {
      coll.tag = Coll.tagName;
      return coll;
    }
    if (tagName)
      coll.tag = tagName;
    return coll;
  }
  function composeCollection(CN, ctx, token, props, onError) {
    const tagToken = props.tag;
    const tagName = !tagToken ? null : ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg));
    if (token.type === "block-seq") {
      const { anchor, newlineAfterProp: nl } = props;
      const lastProp = anchor && tagToken ? anchor.offset > tagToken.offset ? anchor : tagToken : anchor ?? tagToken;
      if (lastProp && (!nl || nl.offset < lastProp.offset)) {
        const message = "Missing newline after block sequence props";
        onError(lastProp, "MISSING_CHAR", message);
      }
    }
    const expType = token.type === "block-map" ? "map" : token.type === "block-seq" ? "seq" : token.start.source === "{" ? "map" : "seq";
    if (!tagToken || !tagName || tagName === "!" || tagName === YAMLMap.YAMLMap.tagName && expType === "map" || tagName === YAMLSeq.YAMLSeq.tagName && expType === "seq") {
      return resolveCollection(CN, ctx, token, onError, tagName);
    }
    let tag = ctx.schema.tags.find((t) => t.tag === tagName && t.collection === expType);
    if (!tag) {
      const kt = ctx.schema.knownTags[tagName];
      if (kt?.collection === expType) {
        ctx.schema.tags.push(Object.assign({}, kt, { default: false }));
        tag = kt;
      } else {
        if (kt) {
          onError(tagToken, "BAD_COLLECTION_TYPE", `${kt.tag} used for ${expType} collection, but expects ${kt.collection ?? "scalar"}`, true);
        } else {
          onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, true);
        }
        return resolveCollection(CN, ctx, token, onError, tagName);
      }
    }
    const coll = resolveCollection(CN, ctx, token, onError, tagName, tag);
    const res = tag.resolve?.(coll, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg), ctx.options) ?? coll;
    const node = identity.isNode(res) ? res : new Scalar.Scalar(res);
    node.range = coll.range;
    node.tag = tagName;
    if (tag?.format)
      node.format = tag.format;
    return node;
  }
  exports.composeCollection = composeCollection;
});

var require_resolve_block_scalar = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  function resolveBlockScalar(ctx, scalar, onError) {
    const start = scalar.offset;
    const header = parseBlockScalarHeader(scalar, ctx.options.strict, onError);
    if (!header)
      return { value: "", type: null, comment: "", range: [start, start, start] };
    const type = header.mode === ">" ? Scalar.Scalar.BLOCK_FOLDED : Scalar.Scalar.BLOCK_LITERAL;
    const lines = scalar.source ? splitLines(scalar.source) : [];
    let chompStart = lines.length;
    for (let i = lines.length - 1;i >= 0; --i) {
      const content = lines[i][1];
      if (content === "" || content === "\r")
        chompStart = i;
      else
        break;
    }
    if (chompStart === 0) {
      const value = header.chomp === "+" && lines.length > 0 ? `
`.repeat(Math.max(1, lines.length - 1)) : "";
      let end = start + header.length;
      if (scalar.source)
        end += scalar.source.length;
      return { value, type, comment: header.comment, range: [start, end, end] };
    }
    let trimIndent = scalar.indent + header.indent;
    let offset = scalar.offset + header.length;
    let contentStart = 0;
    for (let i = 0;i < chompStart; ++i) {
      const [indent, content] = lines[i];
      if (content === "" || content === "\r") {
        if (header.indent === 0 && indent.length > trimIndent)
          trimIndent = indent.length;
      } else {
        if (indent.length < trimIndent) {
          const message = "Block scalars with more-indented leading empty lines must use an explicit indentation indicator";
          onError(offset + indent.length, "MISSING_CHAR", message);
        }
        if (header.indent === 0)
          trimIndent = indent.length;
        contentStart = i;
        if (trimIndent === 0 && !ctx.atRoot) {
          const message = "Block scalar values in collections must be indented";
          onError(offset, "BAD_INDENT", message);
        }
        break;
      }
      offset += indent.length + content.length + 1;
    }
    for (let i = lines.length - 1;i >= chompStart; --i) {
      if (lines[i][0].length > trimIndent)
        chompStart = i + 1;
    }
    let value = "";
    let sep = "";
    let prevMoreIndented = false;
    for (let i = 0;i < contentStart; ++i)
      value += lines[i][0].slice(trimIndent) + `
`;
    for (let i = contentStart;i < chompStart; ++i) {
      let [indent, content] = lines[i];
      offset += indent.length + content.length + 1;
      const crlf = content[content.length - 1] === "\r";
      if (crlf)
        content = content.slice(0, -1);
      if (content && indent.length < trimIndent) {
        const src = header.indent ? "explicit indentation indicator" : "first line";
        const message = `Block scalar lines must not be less indented than their ${src}`;
        onError(offset - content.length - (crlf ? 2 : 1), "BAD_INDENT", message);
        indent = "";
      }
      if (type === Scalar.Scalar.BLOCK_LITERAL) {
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
      } else if (indent.length > trimIndent || content[0] === "\t") {
        if (sep === " ")
          sep = `
`;
        else if (!prevMoreIndented && sep === `
`)
          sep = `

`;
        value += sep + indent.slice(trimIndent) + content;
        sep = `
`;
        prevMoreIndented = true;
      } else if (content === "") {
        if (sep === `
`)
          value += `
`;
        else
          sep = `
`;
      } else {
        value += sep + content;
        sep = " ";
        prevMoreIndented = false;
      }
    }
    switch (header.chomp) {
      case "-":
        break;
      case "+":
        for (let i = chompStart;i < lines.length; ++i)
          value += `
` + lines[i][0].slice(trimIndent);
        if (value[value.length - 1] !== `
`)
          value += `
`;
        break;
      default:
        value += `
`;
    }
    const end = start + header.length + scalar.source.length;
    return { value, type, comment: header.comment, range: [start, end, end] };
  }
  function parseBlockScalarHeader({ offset, props }, strict, onError) {
    if (props[0].type !== "block-scalar-header") {
      onError(props[0], "IMPOSSIBLE", "Block scalar header not found");
      return null;
    }
    const { source } = props[0];
    const mode = source[0];
    let indent = 0;
    let chomp = "";
    let error = -1;
    for (let i = 1;i < source.length; ++i) {
      const ch = source[i];
      if (!chomp && (ch === "-" || ch === "+"))
        chomp = ch;
      else {
        const n = Number(ch);
        if (!indent && n)
          indent = n;
        else if (error === -1)
          error = offset + i;
      }
    }
    if (error !== -1)
      onError(error, "UNEXPECTED_TOKEN", `Block scalar header includes extra characters: ${source}`);
    let hasSpace = false;
    let comment = "";
    let length = source.length;
    for (let i = 1;i < props.length; ++i) {
      const token = props[i];
      switch (token.type) {
        case "space":
          hasSpace = true;
        case "newline":
          length += token.source.length;
          break;
        case "comment":
          if (strict && !hasSpace) {
            const message = "Comments must be separated from other tokens by white space characters";
            onError(token, "MISSING_CHAR", message);
          }
          length += token.source.length;
          comment = token.source.substring(1);
          break;
        case "error":
          onError(token, "UNEXPECTED_TOKEN", token.message);
          length += token.source.length;
          break;
        default: {
          const message = `Unexpected token in block scalar header: ${token.type}`;
          onError(token, "UNEXPECTED_TOKEN", message);
          const ts = token.source;
          if (ts && typeof ts === "string")
            length += ts.length;
        }
      }
    }
    return { mode, indent, chomp, comment, length };
  }
  function splitLines(source) {
    const split = source.split(/\n( *)/);
    const first = split[0];
    const m = first.match(/^( *)/);
    const line0 = m?.[1] ? [m[1], first.slice(m[1].length)] : ["", first];
    const lines = [line0];
    for (let i = 1;i < split.length; i += 2)
      lines.push([split[i], split[i + 1]]);
    return lines;
  }
  exports.resolveBlockScalar = resolveBlockScalar;
});

var require_resolve_flow_scalar = __commonJS(function(exports) {
  var Scalar = require_Scalar();
  var resolveEnd = require_resolve_end();
  function resolveFlowScalar(scalar, strict, onError) {
    const { offset, type, source, end } = scalar;
    let _type;
    let value;
    const _onError = (rel, code, msg) => onError(offset + rel, code, msg);
    switch (type) {
      case "scalar":
        _type = Scalar.Scalar.PLAIN;
        value = plainValue(source, _onError);
        break;
      case "single-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_SINGLE;
        value = singleQuotedValue(source, _onError);
        break;
      case "double-quoted-scalar":
        _type = Scalar.Scalar.QUOTE_DOUBLE;
        value = doubleQuotedValue(source, _onError);
        break;
      default:
        onError(scalar, "UNEXPECTED_TOKEN", `Expected a flow scalar value, but found: ${type}`);
        return {
          value: "",
          type: null,
          comment: "",
          range: [offset, offset + source.length, offset + source.length]
        };
    }
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, strict, onError);
    return {
      value,
      type: _type,
      comment: re.comment,
      range: [offset, valueEnd, re.offset]
    };
  }
  function plainValue(source, onError) {
    let badChar = "";
    switch (source[0]) {
      case "\t":
        badChar = "a tab character";
        break;
      case ",":
        badChar = "flow indicator character ,";
        break;
      case "%":
        badChar = "directive indicator character %";
        break;
      case "|":
      case ">": {
        badChar = `block scalar indicator ${source[0]}`;
        break;
      }
      case "@":
      case "`": {
        badChar = `reserved character ${source[0]}`;
        break;
      }
    }
    if (badChar)
      onError(0, "BAD_SCALAR_START", `Plain value cannot start with ${badChar}`);
    return unfoldLines(source);
  }
  function singleQuotedValue(source, onError) {
    if (source[source.length - 1] !== "'" || source.length === 1)
      onError(source.length, "MISSING_CHAR", "Missing closing 'quote");
    return unfoldLines(source.slice(1, -1)).replace(/''/g, "'");
  }
  function unfoldLines(source) {
    const line = /(.*?)\r?\n/sy;
    let match = line.exec(source);
    if (!match)
      return source;
    let trimEnd, trimBoth;
    try {
      trimEnd = new RegExp("(?<![ \t])[ \t]+$");
      trimBoth = new RegExp("^[ \t]+|(?<![ \t])[ \t]+$", "g");
    } catch {
      trimEnd = /[ \t]+$/;
      trimBoth = /^[ \t]+|[ \t]+$/g;
    }
    let res = match[1].replace(trimEnd, "");
    let sep = " ";
    let pos = line.lastIndex;
    while (match = line.exec(source)) {
      const lm = match[1].replace(trimBoth, "");
      if (lm === "") {
        if (sep === `
`)
          res += sep;
        else
          sep = `
`;
      } else {
        res += sep + lm;
        sep = " ";
      }
      pos = line.lastIndex;
    }
    const last = /[ \t]*(.*)/sy;
    last.lastIndex = pos;
    match = last.exec(source);
    return res + sep + (match?.[1] ?? "");
  }
  function doubleQuotedValue(source, onError) {
    let res = "";
    for (let i = 1;i < source.length - 1; ++i) {
      const ch = source[i];
      if (ch === "\r" && source[i + 1] === `
`)
        continue;
      if (ch === `
`) {
        const { fold, offset } = foldNewline(source, i);
        res += fold;
        i = offset;
      } else if (ch === "\\") {
        let next = source[++i];
        const cc = escapeCodes[next];
        if (cc)
          res += cc;
        else if (next === `
`) {
          next = source[i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "\r" && source[i + 1] === `
`) {
          next = source[++i + 1];
          while (next === " " || next === "\t")
            next = source[++i + 1];
        } else if (next === "x" || next === "u" || next === "U") {
          const length = next === "x" ? 2 : next === "u" ? 4 : 8;
          res += parseCharCode(source, i + 1, length, onError);
          i += length;
        } else {
          const raw = source.substr(i - 1, 2);
          onError(i - 1, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
          res += raw;
        }
      } else if (ch === " " || ch === "\t") {
        const wsStart = i;
        let next = source[i + 1];
        while (next === " " || next === "\t")
          next = source[++i + 1];
        if (next !== `
` && !(next === "\r" && source[i + 2] === `
`))
          res += i > wsStart ? source.slice(wsStart, i + 1) : ch;
      } else {
        res += ch;
      }
    }
    if (source[source.length - 1] !== '"' || source.length === 1)
      onError(source.length, "MISSING_CHAR", 'Missing closing "quote');
    return res;
  }
  function foldNewline(source, offset) {
    let fold = "";
    let ch = source[offset + 1];
    while (ch === " " || ch === "\t" || ch === `
` || ch === "\r") {
      if (ch === "\r" && source[offset + 2] !== `
`)
        break;
      if (ch === `
`)
        fold += `
`;
      offset += 1;
      ch = source[offset + 1];
    }
    if (!fold)
      fold = " ";
    return { fold, offset };
  }
  var escapeCodes = {
    "0": "\x00",
    a: "\x07",
    b: "\b",
    e: "\x1B",
    f: "\f",
    n: `
`,
    r: "\r",
    t: "\t",
    v: "\v",
    N: "\x85",
    _: "\xA0",
    L: "\u2028",
    P: "\u2029",
    " ": " ",
    '"': '"',
    "/": "/",
    "\\": "\\",
    "\t": "\t"
  };
  function parseCharCode(source, offset, length, onError) {
    const cc = source.substr(offset, length);
    const ok = cc.length === length && /^[0-9a-fA-F]+$/.test(cc);
    const code = ok ? parseInt(cc, 16) : NaN;
    try {
      return String.fromCodePoint(code);
    } catch {
      const raw = source.substr(offset - 2, length + 2);
      onError(offset - 2, "BAD_DQ_ESCAPE", `Invalid escape sequence ${raw}`);
      return raw;
    }
  }
  exports.resolveFlowScalar = resolveFlowScalar;
});

var require_compose_scalar = __commonJS(function(exports) {
  var identity = require_identity();
  var Scalar = require_Scalar();
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  function composeScalar(ctx, token, tagToken, onError) {
    const { value, type, comment, range } = token.type === "block-scalar" ? resolveBlockScalar.resolveBlockScalar(ctx, token, onError) : resolveFlowScalar.resolveFlowScalar(token, ctx.options.strict, onError);
    const tagName = tagToken ? ctx.directives.tagName(tagToken.source, (msg) => onError(tagToken, "TAG_RESOLVE_FAILED", msg)) : null;
    let tag;
    if (ctx.options.stringKeys && ctx.atKey) {
      tag = ctx.schema[identity.SCALAR];
    } else if (tagName)
      tag = findScalarTagByName(ctx.schema, value, tagName, tagToken, onError);
    else if (token.type === "scalar")
      tag = findScalarTagByTest(ctx, value, token, onError);
    else
      tag = ctx.schema[identity.SCALAR];
    let scalar;
    try {
      const res = tag.resolve(value, (msg) => onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg), ctx.options);
      scalar = identity.isScalar(res) ? res : new Scalar.Scalar(res);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      onError(tagToken ?? token, "TAG_RESOLVE_FAILED", msg);
      scalar = new Scalar.Scalar(value);
    }
    scalar.range = range;
    scalar.source = value;
    if (type)
      scalar.type = type;
    if (tagName)
      scalar.tag = tagName;
    if (tag.format)
      scalar.format = tag.format;
    if (comment)
      scalar.comment = comment;
    return scalar;
  }
  function findScalarTagByName(schema, value, tagName, tagToken, onError) {
    if (tagName === "!")
      return schema[identity.SCALAR];
    const matchWithTest = [];
    for (const tag of schema.tags) {
      if (!tag.collection && tag.tag === tagName) {
        if (tag.default && tag.test)
          matchWithTest.push(tag);
        else
          return tag;
      }
    }
    for (const tag of matchWithTest)
      if (tag.test?.test(value))
        return tag;
    const kt = schema.knownTags[tagName];
    if (kt && !kt.collection) {
      schema.tags.push(Object.assign({}, kt, { default: false, test: undefined }));
      return kt;
    }
    onError(tagToken, "TAG_RESOLVE_FAILED", `Unresolved tag: ${tagName}`, tagName !== "tag:yaml.org,2002:str");
    return schema[identity.SCALAR];
  }
  function findScalarTagByTest({ atKey, directives, schema }, value, token, onError) {
    const tag = schema.tags.find((tag) => (tag.default === true || atKey && tag.default === "key") && tag.test?.test(value)) || schema[identity.SCALAR];
    if (schema.compat) {
      const compat = schema.compat.find((tag) => tag.default && tag.test?.test(value)) ?? schema[identity.SCALAR];
      if (tag.tag !== compat.tag) {
        const ts = directives.tagString(tag.tag);
        const cs = directives.tagString(compat.tag);
        const msg = `Value may be parsed as either ${ts} or ${cs}`;
        onError(token, "TAG_RESOLVE_FAILED", msg, true);
      }
    }
    return tag;
  }
  exports.composeScalar = composeScalar;
});

var require_util_empty_scalar_position = __commonJS(function(exports) {
  function emptyScalarPosition(offset, before, pos) {
    if (before) {
      pos ?? (pos = before.length);
      for (let i = pos - 1;i >= 0; --i) {
        let st = before[i];
        switch (st.type) {
          case "space":
          case "comment":
          case "newline":
            offset -= st.source.length;
            continue;
        }
        st = before[++i];
        while (st?.type === "space") {
          offset += st.source.length;
          st = before[++i];
        }
        break;
      }
    }
    return offset;
  }
  exports.emptyScalarPosition = emptyScalarPosition;
});

var require_compose_node = __commonJS(function(exports) {
  var Alias = require_Alias();
  var identity = require_identity();
  var composeCollection = require_compose_collection();
  var composeScalar = require_compose_scalar();
  var resolveEnd = require_resolve_end();
  var utilEmptyScalarPosition = require_util_empty_scalar_position();
  var CN = { composeNode, composeEmptyNode };
  function composeNode(ctx, token, props, onError) {
    const atKey = ctx.atKey;
    const { spaceBefore, comment, anchor, tag } = props;
    let node;
    let isSrcToken = true;
    switch (token.type) {
      case "alias":
        node = composeAlias(ctx, token, onError);
        if (anchor || tag)
          onError(token, "ALIAS_PROPS", "An alias node must not specify any properties");
        break;
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "block-scalar":
        node = composeScalar.composeScalar(ctx, token, tag, onError);
        if (anchor)
          node.anchor = anchor.source.substring(1);
        break;
      case "block-map":
      case "block-seq":
      case "flow-collection":
        try {
          node = composeCollection.composeCollection(CN, ctx, token, props, onError);
          if (anchor)
            node.anchor = anchor.source.substring(1);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          onError(token, "RESOURCE_EXHAUSTION", message);
        }
        break;
      default: {
        const message = token.type === "error" ? token.message : `Unsupported token (type: ${token.type})`;
        onError(token, "UNEXPECTED_TOKEN", message);
        isSrcToken = false;
      }
    }
    node ?? (node = composeEmptyNode(ctx, token.offset, undefined, null, props, onError));
    if (anchor && node.anchor === "")
      onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    if (atKey && ctx.options.stringKeys && (!identity.isScalar(node) || typeof node.value !== "string" || node.tag && node.tag !== "tag:yaml.org,2002:str")) {
      const msg = "With stringKeys, all keys must be strings";
      onError(tag ?? token, "NON_STRING_KEY", msg);
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      if (token.type === "scalar" && token.source === "")
        node.comment = comment;
      else
        node.commentBefore = comment;
    }
    if (ctx.options.keepSourceTokens && isSrcToken)
      node.srcToken = token;
    return node;
  }
  function composeEmptyNode(ctx, offset, before, pos, { spaceBefore, comment, anchor, tag, end }, onError) {
    const token = {
      type: "scalar",
      offset: utilEmptyScalarPosition.emptyScalarPosition(offset, before, pos),
      indent: -1,
      source: ""
    };
    const node = composeScalar.composeScalar(ctx, token, tag, onError);
    if (anchor) {
      node.anchor = anchor.source.substring(1);
      if (node.anchor === "")
        onError(anchor, "BAD_ALIAS", "Anchor cannot be an empty string");
    }
    if (spaceBefore)
      node.spaceBefore = true;
    if (comment) {
      node.comment = comment;
      node.range[2] = end;
    }
    return node;
  }
  function composeAlias({ options }, { offset, source, end }, onError) {
    const alias = new Alias.Alias(source.substring(1));
    if (alias.source === "")
      onError(offset, "BAD_ALIAS", "Alias cannot be an empty string");
    if (alias.source.endsWith(":"))
      onError(offset + source.length - 1, "BAD_ALIAS", "Alias ending in : is ambiguous", true);
    const valueEnd = offset + source.length;
    const re = resolveEnd.resolveEnd(end, valueEnd, options.strict, onError);
    alias.range = [offset, valueEnd, re.offset];
    if (re.comment)
      alias.comment = re.comment;
    return alias;
  }
  exports.composeEmptyNode = composeEmptyNode;
  exports.composeNode = composeNode;
});

var require_compose_doc = __commonJS(function(exports) {
  var Document = require_Document();
  var composeNode = require_compose_node();
  var resolveEnd = require_resolve_end();
  var resolveProps = require_resolve_props();
  function composeDoc(options, directives, { offset, start, value, end }, onError) {
    const opts = Object.assign({ _directives: directives }, options);
    const doc = new Document.Document(undefined, opts);
    const ctx = {
      atKey: false,
      atRoot: true,
      directives: doc.directives,
      options: doc.options,
      schema: doc.schema
    };
    const props = resolveProps.resolveProps(start, {
      indicator: "doc-start",
      next: value ?? end?.[0],
      offset,
      onError,
      parentIndent: 0,
      startOnNewline: true
    });
    if (props.found) {
      doc.directives.docStart = true;
      if (value && (value.type === "block-map" || value.type === "block-seq") && !props.hasNewline)
        onError(props.end, "MISSING_CHAR", "Block collection cannot start on same line with directives-end marker");
    }
    doc.contents = value ? composeNode.composeNode(ctx, value, props, onError) : composeNode.composeEmptyNode(ctx, props.end, start, null, props, onError);
    const contentEnd = doc.contents.range[2];
    const re = resolveEnd.resolveEnd(end, contentEnd, false, onError);
    if (re.comment)
      doc.comment = re.comment;
    doc.range = [offset, contentEnd, re.offset];
    return doc;
  }
  exports.composeDoc = composeDoc;
});

var require_composer = __commonJS(function(exports) {
  var node_process = __require("process");
  var directives = require_directives();
  var Document = require_Document();
  var errors = require_errors();
  var identity = require_identity();
  var composeDoc = require_compose_doc();
  var resolveEnd = require_resolve_end();
  function getErrorPos(src) {
    if (typeof src === "number")
      return [src, src + 1];
    if (Array.isArray(src))
      return src.length === 2 ? src : [src[0], src[1]];
    const { offset, source } = src;
    return [offset, offset + (typeof source === "string" ? source.length : 1)];
  }
  function parsePrelude(prelude) {
    let comment = "";
    let atComment = false;
    let afterEmptyLine = false;
    for (let i = 0;i < prelude.length; ++i) {
      const source = prelude[i];
      switch (source[0]) {
        case "#":
          comment += (comment === "" ? "" : afterEmptyLine ? `

` : `
`) + (source.substring(1) || " ");
          atComment = true;
          afterEmptyLine = false;
          break;
        case "%":
          if (prelude[i + 1]?.[0] !== "#")
            i += 1;
          atComment = false;
          break;
        default:
          if (!atComment)
            afterEmptyLine = true;
          atComment = false;
      }
    }
    return { comment, afterEmptyLine };
  }

  class Composer {
    constructor(options = {}) {
      this.doc = null;
      this.atDirectives = false;
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
      this.onError = (source, code, message, warning) => {
        const pos = getErrorPos(source);
        if (warning)
          this.warnings.push(new errors.YAMLWarning(pos, code, message));
        else
          this.errors.push(new errors.YAMLParseError(pos, code, message));
      };
      this.directives = new directives.Directives({ version: options.version || "1.2" });
      this.options = options;
    }
    decorate(doc, afterDoc) {
      const { comment, afterEmptyLine } = parsePrelude(this.prelude);
      if (comment) {
        const dc = doc.contents;
        if (afterDoc) {
          doc.comment = doc.comment ? `${doc.comment}
${comment}` : comment;
        } else if (afterEmptyLine || doc.directives.docStart || !dc) {
          doc.commentBefore = comment;
        } else if (identity.isCollection(dc) && !dc.flow && dc.items.length > 0) {
          let it = dc.items[0];
          if (identity.isPair(it))
            it = it.key;
          const cb = it.commentBefore;
          it.commentBefore = cb ? `${comment}
${cb}` : comment;
        } else {
          const cb = dc.commentBefore;
          dc.commentBefore = cb ? `${comment}
${cb}` : comment;
        }
      }
      if (afterDoc) {
        for (let i = 0;i < this.errors.length; ++i)
          doc.errors.push(this.errors[i]);
        for (let i = 0;i < this.warnings.length; ++i)
          doc.warnings.push(this.warnings[i]);
      } else {
        doc.errors = this.errors;
        doc.warnings = this.warnings;
      }
      this.prelude = [];
      this.errors = [];
      this.warnings = [];
    }
    streamInfo() {
      return {
        comment: parsePrelude(this.prelude).comment,
        directives: this.directives,
        errors: this.errors,
        warnings: this.warnings
      };
    }
    *compose(tokens, forceDoc = false, endOffset = -1) {
      for (const token of tokens)
        yield* this.next(token);
      yield* this.end(forceDoc, endOffset);
    }
    *next(token) {
      if (node_process.env.LOG_STREAM)
        console.dir(token, { depth: null });
      switch (token.type) {
        case "directive":
          this.directives.add(token.source, (offset, message, warning) => {
            const pos = getErrorPos(token);
            pos[0] += offset;
            this.onError(pos, "BAD_DIRECTIVE", message, warning);
          });
          this.prelude.push(token.source);
          this.atDirectives = true;
          break;
        case "document": {
          const doc = composeDoc.composeDoc(this.options, this.directives, token, this.onError);
          if (this.atDirectives && !doc.directives.docStart)
            this.onError(token, "MISSING_CHAR", "Missing directives-end/doc-start indicator line");
          this.decorate(doc, false);
          if (this.doc)
            yield this.doc;
          this.doc = doc;
          this.atDirectives = false;
          break;
        }
        case "byte-order-mark":
        case "space":
          break;
        case "comment":
        case "newline":
          this.prelude.push(token.source);
          break;
        case "error": {
          const msg = token.source ? `${token.message}: ${JSON.stringify(token.source)}` : token.message;
          const error = new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg);
          if (this.atDirectives || !this.doc)
            this.errors.push(error);
          else
            this.doc.errors.push(error);
          break;
        }
        case "doc-end": {
          if (!this.doc) {
            const msg = "Unexpected doc-end without preceding document";
            this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", msg));
            break;
          }
          this.doc.directives.docEnd = true;
          const end = resolveEnd.resolveEnd(token.end, token.offset + token.source.length, this.doc.options.strict, this.onError);
          this.decorate(this.doc, true);
          if (end.comment) {
            const dc = this.doc.comment;
            this.doc.comment = dc ? `${dc}
${end.comment}` : end.comment;
          }
          this.doc.range[2] = end.offset;
          break;
        }
        default:
          this.errors.push(new errors.YAMLParseError(getErrorPos(token), "UNEXPECTED_TOKEN", `Unsupported token ${token.type}`));
      }
    }
    *end(forceDoc = false, endOffset = -1) {
      if (this.doc) {
        this.decorate(this.doc, true);
        yield this.doc;
        this.doc = null;
      } else if (forceDoc) {
        const opts = Object.assign({ _directives: this.directives }, this.options);
        const doc = new Document.Document(undefined, opts);
        if (this.atDirectives)
          this.onError(endOffset, "MISSING_CHAR", "Missing directives-end indicator line");
        doc.range = [0, endOffset, endOffset];
        this.decorate(doc, false);
        yield doc;
      }
    }
  }
  exports.Composer = Composer;
});

var require_cst_scalar = __commonJS(function(exports) {
  var resolveBlockScalar = require_resolve_block_scalar();
  var resolveFlowScalar = require_resolve_flow_scalar();
  var errors = require_errors();
  var stringifyString = require_stringifyString();
  function resolveAsScalar(token, strict = true, onError) {
    if (token) {
      const _onError = (pos, code, message) => {
        const offset = typeof pos === "number" ? pos : Array.isArray(pos) ? pos[0] : pos.offset;
        if (onError)
          onError(offset, code, message);
        else
          throw new errors.YAMLParseError([offset, offset + 1], code, message);
      };
      switch (token.type) {
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return resolveFlowScalar.resolveFlowScalar(token, strict, _onError);
        case "block-scalar":
          return resolveBlockScalar.resolveBlockScalar({ options: { strict } }, token, _onError);
      }
    }
    return null;
  }
  function createScalarToken(value, context) {
    const { implicitKey = false, indent, inFlow = false, offset = -1, type = "PLAIN" } = context;
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey,
      indent: indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    const end = context.end ?? [
      { type: "newline", offset: -1, indent, source: `
` }
    ];
    switch (source[0]) {
      case "|":
      case ">": {
        const he = source.indexOf(`
`);
        const head = source.substring(0, he);
        const body = source.substring(he + 1) + `
`;
        const props = [
          { type: "block-scalar-header", offset, indent, source: head }
        ];
        if (!addEndtoBlockProps(props, end))
          props.push({ type: "newline", offset: -1, indent, source: `
` });
        return { type: "block-scalar", offset, indent, props, source: body };
      }
      case '"':
        return { type: "double-quoted-scalar", offset, indent, source, end };
      case "'":
        return { type: "single-quoted-scalar", offset, indent, source, end };
      default:
        return { type: "scalar", offset, indent, source, end };
    }
  }
  function setScalarValue(token, value, context = {}) {
    let { afterKey = false, implicitKey = false, inFlow = false, type } = context;
    let indent = "indent" in token ? token.indent : null;
    if (afterKey && typeof indent === "number")
      indent += 2;
    if (!type)
      switch (token.type) {
        case "single-quoted-scalar":
          type = "QUOTE_SINGLE";
          break;
        case "double-quoted-scalar":
          type = "QUOTE_DOUBLE";
          break;
        case "block-scalar": {
          const header = token.props[0];
          if (header.type !== "block-scalar-header")
            throw new Error("Invalid block scalar header");
          type = header.source[0] === ">" ? "BLOCK_FOLDED" : "BLOCK_LITERAL";
          break;
        }
        default:
          type = "PLAIN";
      }
    const source = stringifyString.stringifyString({ type, value }, {
      implicitKey: implicitKey || indent === null,
      indent: indent !== null && indent > 0 ? " ".repeat(indent) : "",
      inFlow,
      options: { blockQuote: true, lineWidth: -1 }
    });
    switch (source[0]) {
      case "|":
      case ">":
        setBlockScalarValue(token, source);
        break;
      case '"':
        setFlowScalarValue(token, source, "double-quoted-scalar");
        break;
      case "'":
        setFlowScalarValue(token, source, "single-quoted-scalar");
        break;
      default:
        setFlowScalarValue(token, source, "scalar");
    }
  }
  function setBlockScalarValue(token, source) {
    const he = source.indexOf(`
`);
    const head = source.substring(0, he);
    const body = source.substring(he + 1) + `
`;
    if (token.type === "block-scalar") {
      const header = token.props[0];
      if (header.type !== "block-scalar-header")
        throw new Error("Invalid block scalar header");
      header.source = head;
      token.source = body;
    } else {
      const { offset } = token;
      const indent = "indent" in token ? token.indent : -1;
      const props = [
        { type: "block-scalar-header", offset, indent, source: head }
      ];
      if (!addEndtoBlockProps(props, "end" in token ? token.end : undefined))
        props.push({ type: "newline", offset: -1, indent, source: `
` });
      for (const key of Object.keys(token))
        if (key !== "type" && key !== "offset")
          delete token[key];
      Object.assign(token, { type: "block-scalar", indent, props, source: body });
    }
  }
  function addEndtoBlockProps(props, end) {
    if (end)
      for (const st of end)
        switch (st.type) {
          case "space":
          case "comment":
            props.push(st);
            break;
          case "newline":
            props.push(st);
            return true;
        }
    return false;
  }
  function setFlowScalarValue(token, source, type) {
    switch (token.type) {
      case "scalar":
      case "double-quoted-scalar":
      case "single-quoted-scalar":
        token.type = type;
        token.source = source;
        break;
      case "block-scalar": {
        const end = token.props.slice(1);
        let oa = source.length;
        if (token.props[0].type === "block-scalar-header")
          oa -= token.props[0].source.length;
        for (const tok of end)
          tok.offset += oa;
        delete token.props;
        Object.assign(token, { type, source, end });
        break;
      }
      case "block-map":
      case "block-seq": {
        const offset = token.offset + source.length;
        const nl = { type: "newline", offset, indent: token.indent, source: `
` };
        delete token.items;
        Object.assign(token, { type, source, end: [nl] });
        break;
      }
      default: {
        const indent = "indent" in token ? token.indent : -1;
        const end = "end" in token && Array.isArray(token.end) ? token.end.filter((st) => st.type === "space" || st.type === "comment" || st.type === "newline") : [];
        for (const key of Object.keys(token))
          if (key !== "type" && key !== "offset")
            delete token[key];
        Object.assign(token, { type, indent, source, end });
      }
    }
  }
  exports.createScalarToken = createScalarToken;
  exports.resolveAsScalar = resolveAsScalar;
  exports.setScalarValue = setScalarValue;
});

var require_cst_stringify = __commonJS(function(exports) {
  var stringify = (cst) => ("type" in cst) ? stringifyToken(cst) : stringifyItem(cst);
  function stringifyToken(token) {
    switch (token.type) {
      case "block-scalar": {
        let res = "";
        for (const tok of token.props)
          res += stringifyToken(tok);
        return res + token.source;
      }
      case "block-map":
      case "block-seq": {
        let res = "";
        for (const item of token.items)
          res += stringifyItem(item);
        return res;
      }
      case "flow-collection": {
        let res = token.start.source;
        for (const item of token.items)
          res += stringifyItem(item);
        for (const st of token.end)
          res += st.source;
        return res;
      }
      case "document": {
        let res = stringifyItem(token);
        if (token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
      default: {
        let res = token.source;
        if ("end" in token && token.end)
          for (const st of token.end)
            res += st.source;
        return res;
      }
    }
  }
  function stringifyItem({ start, key, sep, value }) {
    let res = "";
    for (const st of start)
      res += st.source;
    if (key)
      res += stringifyToken(key);
    if (sep)
      for (const st of sep)
        res += st.source;
    if (value)
      res += stringifyToken(value);
    return res;
  }
  exports.stringify = stringify;
});

var require_cst_visit = __commonJS(function(exports) {
  var BREAK = Symbol("break visit");
  var SKIP = Symbol("skip children");
  var REMOVE = Symbol("remove item");
  function visit(cst, visitor) {
    if ("type" in cst && cst.type === "document")
      cst = { start: cst.start, value: cst.value };
    _visit(Object.freeze([]), cst, visitor);
  }
  visit.BREAK = BREAK;
  visit.SKIP = SKIP;
  visit.REMOVE = REMOVE;
  visit.itemAtPath = (cst, path) => {
    let item = cst;
    for (const [field, index] of path) {
      const tok = item?.[field];
      if (tok && "items" in tok) {
        item = tok.items[index];
      } else
        return;
    }
    return item;
  };
  visit.parentCollection = (cst, path) => {
    const parent = visit.itemAtPath(cst, path.slice(0, -1));
    const field = path[path.length - 1][0];
    const coll = parent?.[field];
    if (coll && "items" in coll)
      return coll;
    throw new Error("Parent collection not found");
  };
  function _visit(path, item, visitor) {
    let ctrl = visitor(item, path);
    if (typeof ctrl === "symbol")
      return ctrl;
    for (const field of ["key", "value"]) {
      const token = item[field];
      if (token && "items" in token) {
        for (let i = 0;i < token.items.length; ++i) {
          const ci = _visit(Object.freeze(path.concat([[field, i]])), token.items[i], visitor);
          if (typeof ci === "number")
            i = ci - 1;
          else if (ci === BREAK)
            return BREAK;
          else if (ci === REMOVE) {
            token.items.splice(i, 1);
            i -= 1;
          }
        }
        if (typeof ctrl === "function" && field === "key")
          ctrl = ctrl(item, path);
      }
    }
    return typeof ctrl === "function" ? ctrl(item, path) : ctrl;
  }
  exports.visit = visit;
});

var require_cst = __commonJS(function(exports) {
  var cstScalar = require_cst_scalar();
  var cstStringify = require_cst_stringify();
  var cstVisit = require_cst_visit();
  var BOM = "\uFEFF";
  var DOCUMENT = "\x02";
  var FLOW_END = "\x18";
  var SCALAR = "\x1F";
  var isCollection = (token) => !!token && ("items" in token);
  var isScalar = (token) => !!token && (token.type === "scalar" || token.type === "single-quoted-scalar" || token.type === "double-quoted-scalar" || token.type === "block-scalar");
  function prettyToken(token) {
    switch (token) {
      case BOM:
        return "<BOM>";
      case DOCUMENT:
        return "<DOC>";
      case FLOW_END:
        return "<FLOW_END>";
      case SCALAR:
        return "<SCALAR>";
      default:
        return JSON.stringify(token);
    }
  }
  function tokenType(source) {
    switch (source) {
      case BOM:
        return "byte-order-mark";
      case DOCUMENT:
        return "doc-mode";
      case FLOW_END:
        return "flow-error-end";
      case SCALAR:
        return "scalar";
      case "---":
        return "doc-start";
      case "...":
        return "doc-end";
      case "":
      case `
`:
      case `\r
`:
        return "newline";
      case "-":
        return "seq-item-ind";
      case "?":
        return "explicit-key-ind";
      case ":":
        return "map-value-ind";
      case "{":
        return "flow-map-start";
      case "}":
        return "flow-map-end";
      case "[":
        return "flow-seq-start";
      case "]":
        return "flow-seq-end";
      case ",":
        return "comma";
    }
    switch (source[0]) {
      case " ":
      case "\t":
        return "space";
      case "#":
        return "comment";
      case "%":
        return "directive-line";
      case "*":
        return "alias";
      case "&":
        return "anchor";
      case "!":
        return "tag";
      case "'":
        return "single-quoted-scalar";
      case '"':
        return "double-quoted-scalar";
      case "|":
      case ">":
        return "block-scalar-header";
    }
    return null;
  }
  exports.createScalarToken = cstScalar.createScalarToken;
  exports.resolveAsScalar = cstScalar.resolveAsScalar;
  exports.setScalarValue = cstScalar.setScalarValue;
  exports.stringify = cstStringify.stringify;
  exports.visit = cstVisit.visit;
  exports.BOM = BOM;
  exports.DOCUMENT = DOCUMENT;
  exports.FLOW_END = FLOW_END;
  exports.SCALAR = SCALAR;
  exports.isCollection = isCollection;
  exports.isScalar = isScalar;
  exports.prettyToken = prettyToken;
  exports.tokenType = tokenType;
});

var require_lexer = __commonJS(function(exports) {
  var cst = require_cst();
  function isEmpty(ch) {
    switch (ch) {
      case undefined:
      case " ":
      case `
`:
      case "\r":
      case "\t":
        return true;
      default:
        return false;
    }
  }
  var hexDigits = new Set("0123456789ABCDEFabcdef");
  var tagChars = new Set("0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-#;/?:@&=+$_.!~*'()");
  var flowIndicatorChars = new Set(",[]{}");
  var invalidAnchorChars = new Set(` ,[]{}
\r	`);
  var isNotAnchorChar = (ch) => !ch || invalidAnchorChars.has(ch);

  class Lexer {
    constructor() {
      this.atEnd = false;
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      this.buffer = "";
      this.flowKey = false;
      this.flowLevel = 0;
      this.indentNext = 0;
      this.indentValue = 0;
      this.lineEndPos = null;
      this.next = null;
      this.pos = 0;
    }
    *lex(source, incomplete = false) {
      if (source) {
        if (typeof source !== "string")
          throw TypeError("source is not a string");
        this.buffer = this.buffer ? this.buffer + source : source;
        this.lineEndPos = null;
      }
      this.atEnd = !incomplete;
      let next = this.next ?? "stream";
      while (next && (incomplete || this.hasChars(1)))
        next = yield* this.parseNext(next);
    }
    atLineEnd() {
      let i = this.pos;
      let ch = this.buffer[i];
      while (ch === " " || ch === "\t")
        ch = this.buffer[++i];
      if (!ch || ch === "#" || ch === `
`)
        return true;
      if (ch === "\r")
        return this.buffer[i + 1] === `
`;
      return false;
    }
    charAt(n) {
      return this.buffer[this.pos + n];
    }
    continueScalar(offset) {
      let ch = this.buffer[offset];
      if (this.indentNext > 0) {
        let indent = 0;
        while (ch === " ")
          ch = this.buffer[++indent + offset];
        if (ch === "\r") {
          const next = this.buffer[indent + offset + 1];
          if (next === `
` || !next && !this.atEnd)
            return offset + indent + 1;
        }
        return ch === `
` || indent >= this.indentNext || !ch && !this.atEnd ? offset + indent : -1;
      }
      if (ch === "-" || ch === ".") {
        const dt = this.buffer.substr(offset, 3);
        if ((dt === "---" || dt === "...") && isEmpty(this.buffer[offset + 3]))
          return -1;
      }
      return offset;
    }
    getLine() {
      let end = this.lineEndPos;
      if (typeof end !== "number" || end !== -1 && end < this.pos) {
        end = this.buffer.indexOf(`
`, this.pos);
        this.lineEndPos = end;
      }
      if (end === -1)
        return this.atEnd ? this.buffer.substring(this.pos) : null;
      if (this.buffer[end - 1] === "\r")
        end -= 1;
      return this.buffer.substring(this.pos, end);
    }
    hasChars(n) {
      return this.pos + n <= this.buffer.length;
    }
    setNext(state) {
      this.buffer = this.buffer.substring(this.pos);
      this.pos = 0;
      this.lineEndPos = null;
      this.next = state;
      return null;
    }
    peek(n) {
      return this.buffer.substr(this.pos, n);
    }
    *parseNext(next) {
      switch (next) {
        case "stream":
          return yield* this.parseStream();
        case "line-start":
          return yield* this.parseLineStart();
        case "block-start":
          return yield* this.parseBlockStart();
        case "doc":
          return yield* this.parseDocument();
        case "flow":
          return yield* this.parseFlowCollection();
        case "quoted-scalar":
          return yield* this.parseQuotedScalar();
        case "block-scalar":
          return yield* this.parseBlockScalar();
        case "plain-scalar":
          return yield* this.parsePlainScalar();
      }
    }
    *parseStream() {
      let line = this.getLine();
      if (line === null)
        return this.setNext("stream");
      if (line[0] === cst.BOM) {
        yield* this.pushCount(1);
        line = line.substring(1);
      }
      if (line[0] === "%") {
        let dirEnd = line.length;
        let cs = line.indexOf("#");
        while (cs !== -1) {
          const ch = line[cs - 1];
          if (ch === " " || ch === "\t") {
            dirEnd = cs - 1;
            break;
          } else {
            cs = line.indexOf("#", cs + 1);
          }
        }
        while (true) {
          const ch = line[dirEnd - 1];
          if (ch === " " || ch === "\t")
            dirEnd -= 1;
          else
            break;
        }
        const n = (yield* this.pushCount(dirEnd)) + (yield* this.pushSpaces(true));
        yield* this.pushCount(line.length - n);
        this.pushNewline();
        return "stream";
      }
      if (this.atLineEnd()) {
        const sp = yield* this.pushSpaces(true);
        yield* this.pushCount(line.length - sp);
        yield* this.pushNewline();
        return "stream";
      }
      yield cst.DOCUMENT;
      return yield* this.parseLineStart();
    }
    *parseLineStart() {
      const ch = this.charAt(0);
      if (!ch && !this.atEnd)
        return this.setNext("line-start");
      if (ch === "-" || ch === ".") {
        if (!this.atEnd && !this.hasChars(4))
          return this.setNext("line-start");
        const s = this.peek(3);
        if ((s === "---" || s === "...") && isEmpty(this.charAt(3))) {
          yield* this.pushCount(3);
          this.indentValue = 0;
          this.indentNext = 0;
          return s === "---" ? "doc" : "stream";
        }
      }
      this.indentValue = yield* this.pushSpaces(false);
      if (this.indentNext > this.indentValue && !isEmpty(this.charAt(1)))
        this.indentNext = this.indentValue;
      return yield* this.parseBlockStart();
    }
    *parseBlockStart() {
      const [ch0, ch1] = this.peek(2);
      if (!ch1 && !this.atEnd)
        return this.setNext("block-start");
      if ((ch0 === "-" || ch0 === "?" || ch0 === ":") && isEmpty(ch1)) {
        const n = (yield* this.pushCount(1)) + (yield* this.pushSpaces(true));
        this.indentNext = this.indentValue + 1;
        this.indentValue += n;
        return "block-start";
      }
      return "doc";
    }
    *parseDocument() {
      yield* this.pushSpaces(true);
      const line = this.getLine();
      if (line === null)
        return this.setNext("doc");
      let n = yield* this.pushIndicators();
      switch (line[n]) {
        case "#":
          yield* this.pushCount(line.length - n);
        case undefined:
          yield* this.pushNewline();
          return yield* this.parseLineStart();
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel = 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          return "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "doc";
        case '"':
        case "'":
          return yield* this.parseQuotedScalar();
        case "|":
        case ">":
          n += yield* this.parseBlockScalarHeader();
          n += yield* this.pushSpaces(true);
          yield* this.pushCount(line.length - n);
          yield* this.pushNewline();
          return yield* this.parseBlockScalar();
        default:
          return yield* this.parsePlainScalar();
      }
    }
    *parseFlowCollection() {
      let nl, sp;
      let indent = -1;
      do {
        nl = yield* this.pushNewline();
        if (nl > 0) {
          sp = yield* this.pushSpaces(false);
          this.indentValue = indent = sp;
        } else {
          sp = 0;
        }
        sp += yield* this.pushSpaces(true);
      } while (nl + sp > 0);
      const line = this.getLine();
      if (line === null)
        return this.setNext("flow");
      if (indent !== -1 && indent < this.indentNext && line[0] !== "#" || indent === 0 && (line.startsWith("---") || line.startsWith("...")) && isEmpty(line[3])) {
        const atFlowEndMarker = indent === this.indentNext - 1 && this.flowLevel === 1 && (line[0] === "]" || line[0] === "}");
        if (!atFlowEndMarker) {
          this.flowLevel = 0;
          yield cst.FLOW_END;
          return yield* this.parseLineStart();
        }
      }
      let n = 0;
      while (line[n] === ",") {
        n += yield* this.pushCount(1);
        n += yield* this.pushSpaces(true);
        this.flowKey = false;
      }
      n += yield* this.pushIndicators();
      switch (line[n]) {
        case undefined:
          return "flow";
        case "#":
          yield* this.pushCount(line.length - n);
          return "flow";
        case "{":
        case "[":
          yield* this.pushCount(1);
          this.flowKey = false;
          this.flowLevel += 1;
          return "flow";
        case "}":
        case "]":
          yield* this.pushCount(1);
          this.flowKey = true;
          this.flowLevel -= 1;
          return this.flowLevel ? "flow" : "doc";
        case "*":
          yield* this.pushUntil(isNotAnchorChar);
          return "flow";
        case '"':
        case "'":
          this.flowKey = true;
          return yield* this.parseQuotedScalar();
        case ":": {
          const next = this.charAt(1);
          if (this.flowKey || isEmpty(next) || next === ",") {
            this.flowKey = false;
            yield* this.pushCount(1);
            yield* this.pushSpaces(true);
            return "flow";
          }
        }
        default:
          this.flowKey = false;
          return yield* this.parsePlainScalar();
      }
    }
    *parseQuotedScalar() {
      const quote = this.charAt(0);
      let end = this.buffer.indexOf(quote, this.pos + 1);
      if (quote === "'") {
        while (end !== -1 && this.buffer[end + 1] === "'")
          end = this.buffer.indexOf("'", end + 2);
      } else {
        while (end !== -1) {
          let n = 0;
          while (this.buffer[end - 1 - n] === "\\")
            n += 1;
          if (n % 2 === 0)
            break;
          end = this.buffer.indexOf('"', end + 1);
        }
      }
      const qb = this.buffer.substring(0, end);
      let nl = qb.indexOf(`
`, this.pos);
      if (nl !== -1) {
        while (nl !== -1) {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = qb.indexOf(`
`, cs);
        }
        if (nl !== -1) {
          end = nl - (qb[nl - 1] === "\r" ? 2 : 1);
        }
      }
      if (end === -1) {
        if (!this.atEnd)
          return this.setNext("quoted-scalar");
        end = this.buffer.length;
      }
      yield* this.pushToIndex(end + 1, false);
      return this.flowLevel ? "flow" : "doc";
    }
    *parseBlockScalarHeader() {
      this.blockScalarIndent = -1;
      this.blockScalarKeep = false;
      let i = this.pos;
      while (true) {
        const ch = this.buffer[++i];
        if (ch === "+")
          this.blockScalarKeep = true;
        else if (ch > "0" && ch <= "9")
          this.blockScalarIndent = Number(ch) - 1;
        else if (ch !== "-")
          break;
      }
      return yield* this.pushUntil((ch) => isEmpty(ch) || ch === "#");
    }
    *parseBlockScalar() {
      let nl = this.pos - 1;
      let indent = 0;
      let ch;
      loop:
        for (let i = this.pos;ch = this.buffer[i]; ++i) {
          switch (ch) {
            case " ":
              indent += 1;
              break;
            case `
`:
              nl = i;
              indent = 0;
              break;
            case "\r": {
              const next = this.buffer[i + 1];
              if (!next && !this.atEnd)
                return this.setNext("block-scalar");
              if (next === `
`)
                break;
            }
            default:
              break loop;
          }
        }
      if (!ch && !this.atEnd)
        return this.setNext("block-scalar");
      if (indent >= this.indentNext) {
        if (this.blockScalarIndent === -1)
          this.indentNext = indent;
        else {
          this.indentNext = this.blockScalarIndent + (this.indentNext === 0 ? 1 : this.indentNext);
        }
        do {
          const cs = this.continueScalar(nl + 1);
          if (cs === -1)
            break;
          nl = this.buffer.indexOf(`
`, cs);
        } while (nl !== -1);
        if (nl === -1) {
          if (!this.atEnd)
            return this.setNext("block-scalar");
          nl = this.buffer.length;
        }
      }
      let i = nl + 1;
      ch = this.buffer[i];
      while (ch === " ")
        ch = this.buffer[++i];
      if (ch === "\t") {
        while (ch === "\t" || ch === " " || ch === "\r" || ch === `
`)
          ch = this.buffer[++i];
        nl = i - 1;
      } else if (!this.blockScalarKeep) {
        do {
          let i = nl - 1;
          let ch = this.buffer[i];
          if (ch === "\r")
            ch = this.buffer[--i];
          const lastChar = i;
          while (ch === " ")
            ch = this.buffer[--i];
          if (ch === `
` && i >= this.pos && i + 1 + indent > lastChar)
            nl = i;
          else
            break;
        } while (true);
      }
      yield cst.SCALAR;
      yield* this.pushToIndex(nl + 1, true);
      return yield* this.parseLineStart();
    }
    *parsePlainScalar() {
      const inFlow = this.flowLevel > 0;
      let end = this.pos - 1;
      let i = this.pos - 1;
      let ch;
      while (ch = this.buffer[++i]) {
        if (ch === ":") {
          const next = this.buffer[i + 1];
          if (isEmpty(next) || inFlow && flowIndicatorChars.has(next))
            break;
          end = i;
        } else if (isEmpty(ch)) {
          let next = this.buffer[i + 1];
          if (ch === "\r") {
            if (next === `
`) {
              i += 1;
              ch = `
`;
              next = this.buffer[i + 1];
            } else
              end = i;
          }
          if (next === "#" || inFlow && flowIndicatorChars.has(next))
            break;
          if (ch === `
`) {
            const cs = this.continueScalar(i + 1);
            if (cs === -1)
              break;
            i = Math.max(i, cs - 2);
          }
        } else {
          if (inFlow && flowIndicatorChars.has(ch))
            break;
          end = i;
        }
      }
      if (!ch && !this.atEnd)
        return this.setNext("plain-scalar");
      yield cst.SCALAR;
      yield* this.pushToIndex(end + 1, true);
      return inFlow ? "flow" : "doc";
    }
    *pushCount(n) {
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos += n;
        return n;
      }
      return 0;
    }
    *pushToIndex(i, allowEmpty) {
      const s = this.buffer.slice(this.pos, i);
      if (s) {
        yield s;
        this.pos += s.length;
        return s.length;
      } else if (allowEmpty)
        yield "";
      return 0;
    }
    *pushIndicators() {
      let n = 0;
      loop:
        while (true) {
          switch (this.charAt(0)) {
            case "!":
              n += yield* this.pushTag();
              n += yield* this.pushSpaces(true);
              continue loop;
            case "&":
              n += yield* this.pushUntil(isNotAnchorChar);
              n += yield* this.pushSpaces(true);
              continue loop;
            case "-":
            case "?":
            case ":": {
              const inFlow = this.flowLevel > 0;
              const ch1 = this.charAt(1);
              if (isEmpty(ch1) || inFlow && flowIndicatorChars.has(ch1)) {
                if (!inFlow)
                  this.indentNext = this.indentValue + 1;
                else if (this.flowKey)
                  this.flowKey = false;
                n += yield* this.pushCount(1);
                n += yield* this.pushSpaces(true);
                continue loop;
              }
            }
          }
          break loop;
        }
      return n;
    }
    *pushTag() {
      if (this.charAt(1) === "<") {
        let i = this.pos + 2;
        let ch = this.buffer[i];
        while (!isEmpty(ch) && ch !== ">")
          ch = this.buffer[++i];
        return yield* this.pushToIndex(ch === ">" ? i + 1 : i, false);
      } else {
        let i = this.pos + 1;
        let ch = this.buffer[i];
        while (ch) {
          if (tagChars.has(ch))
            ch = this.buffer[++i];
          else if (ch === "%" && hexDigits.has(this.buffer[i + 1]) && hexDigits.has(this.buffer[i + 2])) {
            ch = this.buffer[i += 3];
          } else
            break;
        }
        return yield* this.pushToIndex(i, false);
      }
    }
    *pushNewline() {
      const ch = this.buffer[this.pos];
      if (ch === `
`)
        return yield* this.pushCount(1);
      else if (ch === "\r" && this.charAt(1) === `
`)
        return yield* this.pushCount(2);
      else
        return 0;
    }
    *pushSpaces(allowTabs) {
      let i = this.pos - 1;
      let ch;
      do {
        ch = this.buffer[++i];
      } while (ch === " " || allowTabs && ch === "\t");
      const n = i - this.pos;
      if (n > 0) {
        yield this.buffer.substr(this.pos, n);
        this.pos = i;
      }
      return n;
    }
    *pushUntil(test) {
      let i = this.pos;
      let ch = this.buffer[i];
      while (!test(ch))
        ch = this.buffer[++i];
      return yield* this.pushToIndex(i, false);
    }
  }
  exports.Lexer = Lexer;
});

var require_line_counter = __commonJS(function(exports) {
  class LineCounter {
    constructor() {
      this.lineStarts = [];
      this.addNewLine = (offset) => this.lineStarts.push(offset);
      this.linePos = (offset) => {
        let low = 0;
        let high = this.lineStarts.length;
        while (low < high) {
          const mid = low + high >> 1;
          if (this.lineStarts[mid] < offset)
            low = mid + 1;
          else
            high = mid;
        }
        if (this.lineStarts[low] === offset)
          return { line: low + 1, col: 1 };
        if (low === 0)
          return { line: 0, col: offset };
        const start = this.lineStarts[low - 1];
        return { line: low, col: offset - start + 1 };
      };
    }
  }
  exports.LineCounter = LineCounter;
});

var require_parser = __commonJS(function(exports) {
  var node_process = __require("process");
  var cst = require_cst();
  var lexer = require_lexer();
  function includesToken(list, type) {
    for (let i = 0;i < list.length; ++i)
      if (list[i].type === type)
        return true;
    return false;
  }
  function findNonEmptyIndex(list) {
    for (let i = 0;i < list.length; ++i) {
      switch (list[i].type) {
        case "space":
        case "comment":
        case "newline":
          break;
        default:
          return i;
      }
    }
    return -1;
  }
  function isFlowToken(token) {
    switch (token?.type) {
      case "alias":
      case "scalar":
      case "single-quoted-scalar":
      case "double-quoted-scalar":
      case "flow-collection":
        return true;
      default:
        return false;
    }
  }
  function getPrevProps(parent) {
    switch (parent.type) {
      case "document":
        return parent.start;
      case "block-map": {
        const it = parent.items[parent.items.length - 1];
        return it.sep ?? it.start;
      }
      case "block-seq":
        return parent.items[parent.items.length - 1].start;
      default:
        return [];
    }
  }
  function getFirstKeyStartProps(prev) {
    if (prev.length === 0)
      return [];
    let i = prev.length;
    loop:
      while (--i >= 0) {
        switch (prev[i].type) {
          case "doc-start":
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
          case "newline":
            break loop;
        }
      }
    while (prev[++i]?.type === "space") {}
    return prev.splice(i, prev.length);
  }
  function arrayPushArray(target, source) {
    if (source.length < 1e5)
      Array.prototype.push.apply(target, source);
    else
      for (let i = 0;i < source.length; ++i)
        target.push(source[i]);
  }
  function fixFlowSeqItems(fc) {
    if (fc.start.type === "flow-seq-start") {
      for (const it of fc.items) {
        if (it.sep && !it.value && !includesToken(it.start, "explicit-key-ind") && !includesToken(it.sep, "map-value-ind")) {
          if (it.key)
            it.value = it.key;
          delete it.key;
          if (isFlowToken(it.value)) {
            if (it.value.end)
              arrayPushArray(it.value.end, it.sep);
            else
              it.value.end = it.sep;
          } else
            arrayPushArray(it.start, it.sep);
          delete it.sep;
        }
      }
    }
  }

  class Parser {
    constructor(onNewLine) {
      this.atNewLine = true;
      this.atScalar = false;
      this.indent = 0;
      this.offset = 0;
      this.onKeyLine = false;
      this.stack = [];
      this.source = "";
      this.type = "";
      this.lexer = new lexer.Lexer;
      this.onNewLine = onNewLine;
    }
    *parse(source, incomplete = false) {
      if (this.onNewLine && this.offset === 0)
        this.onNewLine(0);
      for (const lexeme of this.lexer.lex(source, incomplete))
        yield* this.next(lexeme);
      if (!incomplete)
        yield* this.end();
    }
    *next(source) {
      this.source = source;
      if (node_process.env.LOG_TOKENS)
        console.log("|", cst.prettyToken(source));
      if (this.atScalar) {
        this.atScalar = false;
        yield* this.step();
        this.offset += source.length;
        return;
      }
      const type = cst.tokenType(source);
      if (!type) {
        const message = `Not a YAML token: ${source}`;
        yield* this.pop({ type: "error", offset: this.offset, message, source });
        this.offset += source.length;
      } else if (type === "scalar") {
        this.atNewLine = false;
        this.atScalar = true;
        this.type = "scalar";
      } else {
        this.type = type;
        yield* this.step();
        switch (type) {
          case "newline":
            this.atNewLine = true;
            this.indent = 0;
            if (this.onNewLine)
              this.onNewLine(this.offset + source.length);
            break;
          case "space":
            if (this.atNewLine && source[0] === " ")
              this.indent += source.length;
            break;
          case "explicit-key-ind":
          case "map-value-ind":
          case "seq-item-ind":
            if (this.atNewLine)
              this.indent += source.length;
            break;
          case "doc-mode":
          case "flow-error-end":
            return;
          default:
            this.atNewLine = false;
        }
        this.offset += source.length;
      }
    }
    *end() {
      while (this.stack.length > 0)
        yield* this.pop();
    }
    get sourceToken() {
      const st = {
        type: this.type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
      return st;
    }
    *step() {
      const top = this.peek(1);
      if (this.type === "doc-end" && top?.type !== "doc-end") {
        while (this.stack.length > 0)
          yield* this.pop();
        this.stack.push({
          type: "doc-end",
          offset: this.offset,
          source: this.source
        });
        return;
      }
      if (!top)
        return yield* this.stream();
      switch (top.type) {
        case "document":
          return yield* this.document(top);
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return yield* this.scalar(top);
        case "block-scalar":
          return yield* this.blockScalar(top);
        case "block-map":
          return yield* this.blockMap(top);
        case "block-seq":
          return yield* this.blockSequence(top);
        case "flow-collection":
          return yield* this.flowCollection(top);
        case "doc-end":
          return yield* this.documentEnd(top);
      }
      yield* this.pop();
    }
    peek(n) {
      return this.stack[this.stack.length - n];
    }
    *pop(error) {
      const token = error ?? this.stack.pop();
      if (!token) {
        const message = "Tried to pop an empty stack";
        yield { type: "error", offset: this.offset, source: "", message };
      } else if (this.stack.length === 0) {
        yield token;
      } else {
        const top = this.peek(1);
        if (token.type === "block-scalar") {
          token.indent = "indent" in top ? top.indent : 0;
        } else if (token.type === "flow-collection" && top.type === "document") {
          token.indent = 0;
        }
        if (token.type === "flow-collection")
          fixFlowSeqItems(token);
        switch (top.type) {
          case "document":
            top.value = token;
            break;
          case "block-scalar":
            top.props.push(token);
            break;
          case "block-map": {
            const it = top.items[top.items.length - 1];
            if (it.value) {
              top.items.push({ start: [], key: token, sep: [] });
              this.onKeyLine = true;
              return;
            } else if (it.sep) {
              it.value = token;
            } else {
              Object.assign(it, { key: token, sep: [] });
              this.onKeyLine = !it.explicitKey;
              return;
            }
            break;
          }
          case "block-seq": {
            const it = top.items[top.items.length - 1];
            if (it.value)
              top.items.push({ start: [], value: token });
            else
              it.value = token;
            break;
          }
          case "flow-collection": {
            const it = top.items[top.items.length - 1];
            if (!it || it.value)
              top.items.push({ start: [], key: token, sep: [] });
            else if (it.sep)
              it.value = token;
            else
              Object.assign(it, { key: token, sep: [] });
            return;
          }
          default:
            yield* this.pop();
            yield* this.pop(token);
        }
        if ((top.type === "document" || top.type === "block-map" || top.type === "block-seq") && (token.type === "block-map" || token.type === "block-seq")) {
          const last = token.items[token.items.length - 1];
          if (last && !last.sep && !last.value && last.start.length > 0 && findNonEmptyIndex(last.start) === -1 && (token.indent === 0 || last.start.every((st) => st.type !== "comment" || st.indent < token.indent))) {
            if (top.type === "document")
              top.end = last.start;
            else
              top.items.push({ start: last.start });
            token.items.splice(-1, 1);
          }
        }
      }
    }
    *stream() {
      switch (this.type) {
        case "directive-line":
          yield { type: "directive", offset: this.offset, source: this.source };
          return;
        case "byte-order-mark":
        case "space":
        case "comment":
        case "newline":
          yield this.sourceToken;
          return;
        case "doc-mode":
        case "doc-start": {
          const doc = {
            type: "document",
            offset: this.offset,
            start: []
          };
          if (this.type === "doc-start")
            doc.start.push(this.sourceToken);
          this.stack.push(doc);
          return;
        }
      }
      yield {
        type: "error",
        offset: this.offset,
        message: `Unexpected ${this.type} token in YAML stream`,
        source: this.source
      };
    }
    *document(doc) {
      if (doc.value)
        return yield* this.lineEnd(doc);
      switch (this.type) {
        case "doc-start": {
          if (findNonEmptyIndex(doc.start) !== -1) {
            yield* this.pop();
            yield* this.step();
          } else
            doc.start.push(this.sourceToken);
          return;
        }
        case "anchor":
        case "tag":
        case "space":
        case "comment":
        case "newline":
          doc.start.push(this.sourceToken);
          return;
      }
      const bv = this.startBlockValue(doc);
      if (bv)
        this.stack.push(bv);
      else {
        yield {
          type: "error",
          offset: this.offset,
          message: `Unexpected ${this.type} token in YAML document`,
          source: this.source
        };
      }
    }
    *scalar(scalar) {
      if (this.type === "map-value-ind") {
        const prev = getPrevProps(this.peek(2));
        const start = getFirstKeyStartProps(prev);
        let sep;
        if (scalar.end) {
          sep = scalar.end;
          sep.push(this.sourceToken);
          delete scalar.end;
        } else
          sep = [this.sourceToken];
        const map = {
          type: "block-map",
          offset: scalar.offset,
          indent: scalar.indent,
          items: [{ start, key: scalar, sep }]
        };
        this.onKeyLine = true;
        this.stack[this.stack.length - 1] = map;
      } else
        yield* this.lineEnd(scalar);
    }
    *blockScalar(scalar) {
      switch (this.type) {
        case "space":
        case "comment":
        case "newline":
          scalar.props.push(this.sourceToken);
          return;
        case "scalar":
          scalar.source = this.source;
          this.atNewLine = true;
          this.indent = 0;
          if (this.onNewLine) {
            let nl = this.source.indexOf(`
`) + 1;
            while (nl !== 0) {
              this.onNewLine(this.offset + nl);
              nl = this.source.indexOf(`
`, nl) + 1;
            }
          }
          yield* this.pop();
          break;
        default:
          yield* this.pop();
          yield* this.step();
      }
    }
    *blockMap(map) {
      const it = map.items[map.items.length - 1];
      switch (this.type) {
        case "newline":
          this.onKeyLine = false;
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            it.start.push(this.sourceToken);
          }
          return;
        case "space":
        case "comment":
          if (it.value) {
            map.items.push({ start: [this.sourceToken] });
          } else if (it.sep) {
            it.sep.push(this.sourceToken);
          } else {
            if (this.atIndentedComment(it.start, map.indent)) {
              const prev = map.items[map.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                map.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
      }
      if (this.indent >= map.indent) {
        const atMapIndent = !this.onKeyLine && this.indent === map.indent;
        const atNextItem = atMapIndent && (it.sep || it.explicitKey) && this.type !== "seq-item-ind";
        let start = [];
        if (atNextItem && it.sep && !it.value) {
          const nl = [];
          for (let i = 0;i < it.sep.length; ++i) {
            const st = it.sep[i];
            switch (st.type) {
              case "newline":
                nl.push(i);
                break;
              case "space":
                break;
              case "comment":
                if (st.indent > map.indent)
                  nl.length = 0;
                break;
              default:
                nl.length = 0;
            }
          }
          if (nl.length >= 2)
            start = it.sep.splice(nl[1]);
        }
        switch (this.type) {
          case "anchor":
          case "tag":
            if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map.items.push({ start });
              this.onKeyLine = true;
            } else if (it.sep) {
              it.sep.push(this.sourceToken);
            } else {
              it.start.push(this.sourceToken);
            }
            return;
          case "explicit-key-ind":
            if (!it.sep && !it.explicitKey) {
              it.start.push(this.sourceToken);
              it.explicitKey = true;
            } else if (atNextItem || it.value) {
              start.push(this.sourceToken);
              map.items.push({ start, explicitKey: true });
            } else {
              this.stack.push({
                type: "block-map",
                offset: this.offset,
                indent: this.indent,
                items: [{ start: [this.sourceToken], explicitKey: true }]
              });
            }
            this.onKeyLine = true;
            return;
          case "map-value-ind":
            if (it.explicitKey) {
              if (!it.sep) {
                if (includesToken(it.start, "newline")) {
                  Object.assign(it, { key: null, sep: [this.sourceToken] });
                } else {
                  const start = getFirstKeyStartProps(it.start);
                  this.stack.push({
                    type: "block-map",
                    offset: this.offset,
                    indent: this.indent,
                    items: [{ start, key: null, sep: [this.sourceToken] }]
                  });
                }
              } else if (it.value) {
                map.items.push({ start: [], key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key: null, sep: [this.sourceToken] }]
                });
              } else if (isFlowToken(it.key) && !includesToken(it.sep, "newline")) {
                const start = getFirstKeyStartProps(it.start);
                const key = it.key;
                const sep = it.sep;
                sep.push(this.sourceToken);
                delete it.key;
                delete it.sep;
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start, key, sep }]
                });
              } else if (start.length > 0) {
                it.sep = it.sep.concat(start, this.sourceToken);
              } else {
                it.sep.push(this.sourceToken);
              }
            } else {
              if (!it.sep) {
                Object.assign(it, { key: null, sep: [this.sourceToken] });
              } else if (it.value || atNextItem) {
                map.items.push({ start, key: null, sep: [this.sourceToken] });
              } else if (includesToken(it.sep, "map-value-ind")) {
                this.stack.push({
                  type: "block-map",
                  offset: this.offset,
                  indent: this.indent,
                  items: [{ start: [], key: null, sep: [this.sourceToken] }]
                });
              } else {
                it.sep.push(this.sourceToken);
              }
            }
            this.onKeyLine = true;
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (atNextItem || it.value) {
              map.items.push({ start, key: fs, sep: [] });
              this.onKeyLine = true;
            } else if (it.sep) {
              this.stack.push(fs);
            } else {
              Object.assign(it, { key: fs, sep: [] });
              this.onKeyLine = true;
            }
            return;
          }
          default: {
            const bv = this.startBlockValue(map);
            if (bv) {
              if (bv.type === "block-seq") {
                if (!it.explicitKey && it.sep && !includesToken(it.sep, "newline")) {
                  yield* this.pop({
                    type: "error",
                    offset: this.offset,
                    message: "Unexpected block-seq-ind on same line with key",
                    source: this.source
                  });
                  return;
                }
              } else if (atMapIndent) {
                map.items.push({ start });
              }
              this.stack.push(bv);
              return;
            }
          }
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *blockSequence(seq) {
      const it = seq.items[seq.items.length - 1];
      switch (this.type) {
        case "newline":
          if (it.value) {
            const end = "end" in it.value ? it.value.end : undefined;
            const last = Array.isArray(end) ? end[end.length - 1] : undefined;
            if (last?.type === "comment")
              end?.push(this.sourceToken);
            else
              seq.items.push({ start: [this.sourceToken] });
          } else
            it.start.push(this.sourceToken);
          return;
        case "space":
        case "comment":
          if (it.value)
            seq.items.push({ start: [this.sourceToken] });
          else {
            if (this.atIndentedComment(it.start, seq.indent)) {
              const prev = seq.items[seq.items.length - 2];
              const end = prev?.value?.end;
              if (Array.isArray(end)) {
                arrayPushArray(end, it.start);
                end.push(this.sourceToken);
                seq.items.pop();
                return;
              }
            }
            it.start.push(this.sourceToken);
          }
          return;
        case "anchor":
        case "tag":
          if (it.value || this.indent <= seq.indent)
            break;
          it.start.push(this.sourceToken);
          return;
        case "seq-item-ind":
          if (this.indent !== seq.indent)
            break;
          if (it.value || includesToken(it.start, "seq-item-ind"))
            seq.items.push({ start: [this.sourceToken] });
          else
            it.start.push(this.sourceToken);
          return;
      }
      if (this.indent > seq.indent) {
        const bv = this.startBlockValue(seq);
        if (bv) {
          this.stack.push(bv);
          return;
        }
      }
      yield* this.pop();
      yield* this.step();
    }
    *flowCollection(fc) {
      const it = fc.items[fc.items.length - 1];
      if (this.type === "flow-error-end") {
        let top;
        do {
          yield* this.pop();
          top = this.peek(1);
        } while (top?.type === "flow-collection");
      } else if (fc.end.length === 0) {
        switch (this.type) {
          case "comma":
          case "explicit-key-ind":
            if (!it || it.sep)
              fc.items.push({ start: [this.sourceToken] });
            else
              it.start.push(this.sourceToken);
            return;
          case "map-value-ind":
            if (!it || it.value)
              fc.items.push({ start: [], key: null, sep: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              Object.assign(it, { key: null, sep: [this.sourceToken] });
            return;
          case "space":
          case "comment":
          case "newline":
          case "anchor":
          case "tag":
            if (!it || it.value)
              fc.items.push({ start: [this.sourceToken] });
            else if (it.sep)
              it.sep.push(this.sourceToken);
            else
              it.start.push(this.sourceToken);
            return;
          case "alias":
          case "scalar":
          case "single-quoted-scalar":
          case "double-quoted-scalar": {
            const fs = this.flowScalar(this.type);
            if (!it || it.value)
              fc.items.push({ start: [], key: fs, sep: [] });
            else if (it.sep)
              this.stack.push(fs);
            else
              Object.assign(it, { key: fs, sep: [] });
            return;
          }
          case "flow-map-end":
          case "flow-seq-end":
            fc.end.push(this.sourceToken);
            return;
        }
        const bv = this.startBlockValue(fc);
        if (bv)
          this.stack.push(bv);
        else {
          yield* this.pop();
          yield* this.step();
        }
      } else {
        const parent = this.peek(2);
        if (parent.type === "block-map" && (this.type === "map-value-ind" && parent.indent === fc.indent || this.type === "newline" && !parent.items[parent.items.length - 1].sep)) {
          yield* this.pop();
          yield* this.step();
        } else if (this.type === "map-value-ind" && parent.type !== "flow-collection") {
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          fixFlowSeqItems(fc);
          const sep = fc.end.splice(1, fc.end.length);
          sep.push(this.sourceToken);
          const map = {
            type: "block-map",
            offset: fc.offset,
            indent: fc.indent,
            items: [{ start, key: fc, sep }]
          };
          this.onKeyLine = true;
          this.stack[this.stack.length - 1] = map;
        } else {
          yield* this.lineEnd(fc);
        }
      }
    }
    flowScalar(type) {
      if (this.onNewLine) {
        let nl = this.source.indexOf(`
`) + 1;
        while (nl !== 0) {
          this.onNewLine(this.offset + nl);
          nl = this.source.indexOf(`
`, nl) + 1;
        }
      }
      return {
        type,
        offset: this.offset,
        indent: this.indent,
        source: this.source
      };
    }
    startBlockValue(parent) {
      switch (this.type) {
        case "alias":
        case "scalar":
        case "single-quoted-scalar":
        case "double-quoted-scalar":
          return this.flowScalar(this.type);
        case "block-scalar-header":
          return {
            type: "block-scalar",
            offset: this.offset,
            indent: this.indent,
            props: [this.sourceToken],
            source: ""
          };
        case "flow-map-start":
        case "flow-seq-start":
          return {
            type: "flow-collection",
            offset: this.offset,
            indent: this.indent,
            start: this.sourceToken,
            items: [],
            end: []
          };
        case "seq-item-ind":
          return {
            type: "block-seq",
            offset: this.offset,
            indent: this.indent,
            items: [{ start: [this.sourceToken] }]
          };
        case "explicit-key-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          start.push(this.sourceToken);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, explicitKey: true }]
          };
        }
        case "map-value-ind": {
          this.onKeyLine = true;
          const prev = getPrevProps(parent);
          const start = getFirstKeyStartProps(prev);
          return {
            type: "block-map",
            offset: this.offset,
            indent: this.indent,
            items: [{ start, key: null, sep: [this.sourceToken] }]
          };
        }
      }
      return null;
    }
    atIndentedComment(start, indent) {
      if (this.type !== "comment")
        return false;
      if (this.indent <= indent)
        return false;
      return start.every((st) => st.type === "newline" || st.type === "space");
    }
    *documentEnd(docEnd) {
      if (this.type !== "doc-mode") {
        if (docEnd.end)
          docEnd.end.push(this.sourceToken);
        else
          docEnd.end = [this.sourceToken];
        if (this.type === "newline")
          yield* this.pop();
      }
    }
    *lineEnd(token) {
      switch (this.type) {
        case "comma":
        case "doc-start":
        case "doc-end":
        case "flow-seq-end":
        case "flow-map-end":
        case "map-value-ind":
          yield* this.pop();
          yield* this.step();
          break;
        case "newline":
          this.onKeyLine = false;
        case "space":
        case "comment":
        default:
          if (token.end)
            token.end.push(this.sourceToken);
          else
            token.end = [this.sourceToken];
          if (this.type === "newline")
            yield* this.pop();
      }
    }
  }
  exports.Parser = Parser;
});

var require_public_api = __commonJS(function(exports) {
  var composer = require_composer();
  var Document = require_Document();
  var errors = require_errors();
  var log = require_log();
  var identity = require_identity();
  var lineCounter = require_line_counter();
  var parser = require_parser();
  function parseOptions(options) {
    const prettyErrors = options.prettyErrors !== false;
    const lineCounter$1 = options.lineCounter || prettyErrors && new lineCounter.LineCounter || null;
    return { lineCounter: lineCounter$1, prettyErrors };
  }
  function parseAllDocuments(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter?.addNewLine);
    const composer$1 = new composer.Composer(options);
    const docs = Array.from(composer$1.compose(parser$1.parse(source)));
    if (prettyErrors && lineCounter)
      for (const doc of docs) {
        doc.errors.forEach(errors.prettifyError(source, lineCounter));
        doc.warnings.forEach(errors.prettifyError(source, lineCounter));
      }
    if (docs.length > 0)
      return docs;
    return Object.assign([], { empty: true }, composer$1.streamInfo());
  }
  function parseDocument(source, options = {}) {
    const { lineCounter, prettyErrors } = parseOptions(options);
    const parser$1 = new parser.Parser(lineCounter?.addNewLine);
    const composer$1 = new composer.Composer(options);
    let doc = null;
    for (const _doc of composer$1.compose(parser$1.parse(source), true, source.length)) {
      if (!doc)
        doc = _doc;
      else if (doc.options.logLevel !== "silent") {
        doc.errors.push(new errors.YAMLParseError(_doc.range.slice(0, 2), "MULTIPLE_DOCS", "Source contains multiple documents; please use YAML.parseAllDocuments()"));
        break;
      }
    }
    if (prettyErrors && lineCounter) {
      doc.errors.forEach(errors.prettifyError(source, lineCounter));
      doc.warnings.forEach(errors.prettifyError(source, lineCounter));
    }
    return doc;
  }
  function parse(src, reviver, options) {
    let _reviver = undefined;
    if (typeof reviver === "function") {
      _reviver = reviver;
    } else if (options === undefined && reviver && typeof reviver === "object") {
      options = reviver;
    }
    const doc = parseDocument(src, options);
    if (!doc)
      return null;
    doc.warnings.forEach((warning) => log.warn(doc.options.logLevel, warning));
    if (doc.errors.length > 0) {
      if (doc.options.logLevel !== "silent")
        throw doc.errors[0];
      else
        doc.errors = [];
    }
    return doc.toJS(Object.assign({ reviver: _reviver }, options));
  }
  function stringify(value, replacer, options) {
    let _replacer = null;
    if (typeof replacer === "function" || Array.isArray(replacer)) {
      _replacer = replacer;
    } else if (options === undefined && replacer) {
      options = replacer;
    }
    if (typeof options === "string")
      options = options.length;
    if (typeof options === "number") {
      const indent = Math.round(options);
      options = indent < 1 ? undefined : indent > 8 ? { indent: 8 } : { indent };
    }
    if (value === undefined) {
      const { keepUndefined } = options ?? replacer ?? {};
      if (!keepUndefined)
        return;
    }
    if (identity.isDocument(value) && !_replacer)
      return value.toString(options);
    return new Document.Document(value, _replacer, options).toString(options);
  }
  exports.parse = parse;
  exports.parseAllDocuments = parseAllDocuments;
  exports.parseDocument = parseDocument;
  exports.stringify = stringify;
});

// packages/cli/src/cli.ts
import { resolve } from "path";

// packages/cli/src/lib/errors.ts
class CliError extends Error {
  kind;
  exitCode;
  constructor(kind, message, exitCode) {
    super(message);
    this.name = kind;
    this.kind = kind;
    this.exitCode = exitCode;
  }
}

class UsageError extends CliError {
  constructor(message) {
    super("usage", message, 2);
  }
}

class ConfigError extends CliError {
  constructor(message) {
    super("config", message, 1);
  }
}

class StaleError extends CliError {
  constructor(message) {
    super("stale", message, 2);
  }
}

class IntegrityError extends CliError {
  constructor(message) {
    super("integrity", message, 3);
  }
}

class NetworkError extends CliError {
  constructor(message) {
    super("network", message, 1);
  }
}

class IoError extends CliError {
  constructor(message) {
    super("io", message, 1);
  }
}

// packages/cli/src/lib/args.ts
var GLOBAL_BOOL = new Map([
  ["-h", "help"],
  ["--help", "help"],
  ["--version", "version"],
  ["--json", "json"],
  ["-q", "quiet"],
  ["--quiet", "quiet"],
  ["--plain", "plain"],
  ["--dry-run", "dryRun"]
]);
var GLOBAL_VALUE = new Map([
  ["--timeout", "timeoutMs"],
  ["--root", "root"]
]);
var COMMAND_FLAGS = {
  init: { agent: "bool", pr: "bool", catalog: "value" },
  add: { mode: "value", bind: "value", domain: "value", role: "value", stage: "value" },
  remove: { reason: "value" },
  lock: { upgrade: "bool", "upgrade-practice": "value", allow: "value", locked: "bool" },
  sync: { frozen: "bool" },
  check: { locked: "bool", frozen: "bool" }
};
var COMMANDS = Object.keys(COMMAND_FLAGS);
function parseArgv(argv) {
  const globals = {
    help: false,
    version: false,
    json: false,
    quiet: false,
    plain: false,
    dryRun: false,
    timeoutMs: 30000,
    root: process.cwd()
  };
  const rest = [];
  for (let i = 0;i < argv.length; i++) {
    const token = argv[i];
    const boolKey = GLOBAL_BOOL.get(token);
    if (boolKey) {
      globals[boolKey] = true;
      continue;
    }
    const valueKey = GLOBAL_VALUE.get(token);
    if (valueKey) {
      const value = argv[++i];
      if (value === undefined || value.startsWith("-"))
        throw new UsageError(`${token} needs a value`);
      if (valueKey === "timeoutMs") {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1)
          throw new UsageError(`${token} needs a positive integer in milliseconds`);
        globals.timeoutMs = n;
      } else {
        globals.root = value;
      }
      continue;
    }
    rest.push(token);
  }
  const command = rest[0];
  const positionals = [];
  const flags = new Map;
  if (!command)
    return { globals, positionals, flags };
  const spec = COMMAND_FLAGS[command];
  if (!spec)
    return { globals, command, positionals: rest.slice(1), flags };
  for (let i = 1;i < rest.length; i++) {
    const token = rest[i];
    if (!token.startsWith("-") || token === "-") {
      positionals.push(token);
      continue;
    }
    const name = token.startsWith("--") ? token.slice(2) : token.slice(1);
    const kind = spec[name];
    if (!kind)
      throw new UsageError(`unknown flag ${token} for ${command}`);
    if (kind === "bool") {
      flags.set(name, [...flags.get(name) ?? [], "true"]);
      continue;
    }
    const value = rest[++i];
    if (value === undefined || value.startsWith("-"))
      throw new UsageError(`${token} needs a value`);
    flags.set(name, [...flags.get(name) ?? [], value]);
  }
  return { globals, command, positionals, flags };
}

// packages/cli/src/lib/commands/add.ts
import { existsSync as existsSync4, readFileSync as readFileSync4 } from "fs";
import { join as join5 } from "path";

var composer = require_composer();
var Document = require_Document();
var Schema = require_Schema();
var errors = require_errors();
var Alias = require_Alias();
var identity = require_identity();
var Pair = require_Pair();
var Scalar = require_Scalar();
var YAMLMap = require_YAMLMap();
var YAMLSeq = require_YAMLSeq();
var cst = require_cst();
var lexer = require_lexer();
var lineCounter = require_line_counter();
var parser = require_parser();
var publicApi = require_public_api();
var visit = require_visit();
var $Composer = composer.Composer;
var $Document = Document.Document;
var $Schema = Schema.Schema;
var $YAMLError = errors.YAMLError;
var $YAMLParseError = errors.YAMLParseError;
var $YAMLWarning = errors.YAMLWarning;
var $Alias = Alias.Alias;
var $isAlias = identity.isAlias;
var $isCollection = identity.isCollection;
var $isDocument = identity.isDocument;
var $isMap = identity.isMap;
var $isNode = identity.isNode;
var $isPair = identity.isPair;
var $isScalar = identity.isScalar;
var $isSeq = identity.isSeq;
var $Pair = Pair.Pair;
var $Scalar = Scalar.Scalar;
var $YAMLMap = YAMLMap.YAMLMap;
var $YAMLSeq = YAMLSeq.YAMLSeq;
var $Lexer = lexer.Lexer;
var $LineCounter = lineCounter.LineCounter;
var $Parser = parser.Parser;
var $parse = publicApi.parse;
var $parseAllDocuments = publicApi.parseAllDocuments;
var $parseDocument = publicApi.parseDocument;
var $stringify = publicApi.stringify;
var $visit = visit.visit;
var $visitAsync = visit.visitAsync;

// packages/cli/src/lib/frontmatter.ts
var ID = /^BP-\d{4}$/;
var SEMVER = /^\d+\.\d+\.\d+$/;
function parseMarkdown(raw) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw);
  if (!m)
    throw new IntegrityError("markdown has no YAML frontmatter");
  let data;
  try {
    data = $parse(m[1]);
  } catch (e) {
    throw new IntegrityError(`invalid YAML frontmatter: ${e.message}`);
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new IntegrityError("frontmatter is not a YAML mapping");
  }
  return { data, body: raw.slice(m[0].length) };
}
var asArray = (v) => Array.isArray(v) ? v.map(String) : [];
function practiceFromMarkdown(raw) {
  const { data, body } = parseMarkdown(raw);
  const id = String(data.id ?? "");
  const version = String(data.version ?? "");
  if (!ID.test(id))
    throw new IntegrityError(`frontmatter id ${JSON.stringify(data.id)} is not BP-NNNN`);
  if (!SEMVER.test(version))
    throw new IntegrityError(`${id}: frontmatter version ${JSON.stringify(data.version)} is not semver`);
  const sources = Array.isArray(data.sources) ? data.sources.map((s) => {
    const o = s ?? {};
    return {
      title: String(o.title ?? ""),
      url: String(o.url ?? ""),
      ...o.note === undefined ? {} : { note: String(o.note) }
    };
  }) : [];
  return {
    id,
    version,
    frontmatter: data,
    title: String(data.title ?? ""),
    description: String(data.description ?? ""),
    domain: String(data.domain ?? ""),
    type: String(data.type ?? ""),
    roles: asArray(data.roles),
    stage: asArray(data.stage),
    status: String(data.status ?? ""),
    related: asArray(data.related),
    superseded_by: data.superseded_by == null ? null : String(data.superseded_by),
    sources,
    body
  };
}

// packages/cli/src/lib/hash.ts
import { createHash } from "crypto";
function normalize(s) {
  return s.replace(/\r\n?/g, `
`).split(`
`).map((l) => l.trimEnd()).join(`
`).trim();
}
function contentHash(p) {
  const payload = {
    title: p.title,
    description: normalize(p.description),
    domain: p.domain,
    type: p.type,
    roles: p.roles,
    stage: p.stage,
    status: p.status,
    related: p.related,
    superseded_by: p.superseded_by,
    sources: p.sources.map((s) => ({ title: s.title, url: s.url, note: s.note })),
    body: normalize(p.body)
  };
  return "sha256:" + createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}
function sha256Hex(data) {
  return createHash("sha256").update(data).digest("hex");
}
function sortKeys(value) {
  if (Array.isArray(value))
    return value.map(sortKeys);
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const obj = value;
    return Object.fromEntries(Object.keys(obj).sort().map((k) => [k, sortKeys(obj[k])]));
  }
  return value;
}
function canonicalJson(value) {
  return JSON.stringify(sortKeys(value), null, 2) + `
`;
}

// packages/cli/src/lib/rules.ts
import { createHash as createHash2 } from "crypto";
var NUMBERED = /^(\d+)\.\s+\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;
var BOLD = /\*\*(MUST NOT|MUST|SHOULD NOT|SHOULD|MAY)\*\*/;
var base = (keyword) => keyword.startsWith("MUST") ? "MUST" : keyword.startsWith("SHOULD") ? "SHOULD" : "MAY";
var normalizeRule = (s) => s.normalize("NFC").replace(/\s+/g, " ").trim();
var ruleDigest = (text) => "sha256:" + createHash2("sha256").update(normalizeRule(text), "utf8").digest("hex");
function parseRuleTexts(markdown) {
  const start = /^##[ \t]+Rules[ \t]*$/m.exec(markdown);
  if (!start)
    throw new IntegrityError('practice has no "## Rules" section');
  const rest = markdown.slice(start.index + start[0].length);
  const next = /^##[ \t]+/m.exec(rest);
  const section = next ? rest.slice(0, next.index) : rest;
  const rules = [];
  let open = false;
  for (const line of section.replace(/\r\n?/g, `
`).split(`
`)) {
    const m = NUMBERED.exec(line);
    if (m) {
      rules.push({ n: Number(m[1]), modality: m[2], lines: [line.replace(/^\d+\.\s+/, "")] });
      open = true;
      continue;
    }
    if (/^\s*\d+\.\s/.test(line))
      throw new IntegrityError(`rule line has no bold MUST/SHOULD/MAY keyword: ${line.trim().slice(0, 80)}`);
    if (/^\S/.test(line) && BOLD.test(line))
      throw new IntegrityError(`rule keyword is not on a numbered item: ${line.trim().slice(0, 80)}`);
    if (/^\S/.test(line))
      open = false;
    else if (open)
      rules[rules.length - 1].lines.push(line);
  }
  if (!rules.length)
    throw new IntegrityError('"## Rules" has no numbered rules');
  for (let i = 0;i < rules.length; i++) {
    if (rules[i].n !== i + 1) {
      throw new IntegrityError(`rules are not numbered sequentially from 1: found ${rules[i].n} at position ${i + 1}`);
    }
  }
  return rules.map(({ n, modality, lines }) => {
    const text = lines.map((l) => l.trimEnd()).join(`
`).trim();
    return { n, keyword: base(modality), modality, text, digest: ruleDigest(text) };
  });
}
function parseRules(markdown) {
  return parseRuleTexts(markdown).map(({ n, keyword }) => ({ n, keyword }));
}

// packages/cli/src/lib/semver.ts
function parseSemver(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
function semverLevel(from, to) {
  const a = parseSemver(from);
  const b = parseSemver(to);
  if (!a || !b)
    throw new Error(`invalid semver: ${!a ? from : to}`);
  if (a[0] !== b[0])
    return b[0] > a[0] ? "major" : "older";
  if (a[1] !== b[1])
    return b[1] > a[1] ? "minor" : "older";
  if (a[2] !== b[2])
    return b[2] > a[2] ? "patch" : "older";
  return "none";
}

// packages/cli/src/lib/catalog.ts
var ID2 = /^BP-\d{4}$/;
var HASH = /^sha256:[0-9a-f]{64}$/;
var DOMAIN = /^D(\.[A-Z]{2,4}){1,3}$/;
var STAGES = ["plan", "build", "verify", "operate"];
var isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function reqStr(v, path) {
  if (typeof v !== "string")
    throw new IntegrityError(`catalogue: ${path} must be a string`);
  return v;
}
function strArray(v, path) {
  if (v === undefined)
    return [];
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) {
    throw new IntegrityError(`catalogue: ${path} must be an array of strings`);
  }
  return v;
}
function parseSource(v, path) {
  if (!isObject(v))
    throw new IntegrityError(`catalogue: ${path} must be an object`);
  const title = reqStr(v.title, `${path}.title`);
  const url = reqStr(v.url, `${path}.url`);
  const note = v.note === undefined ? undefined : reqStr(v.note, `${path}.note`);
  return { title, url, ...note === undefined ? {} : { note } };
}
function parseEntry(v, i) {
  const path = `practices[${i}]`;
  if (!isObject(v))
    throw new IntegrityError(`catalogue: ${path} must be an object`);
  const id = reqStr(v.id, `${path}.id`);
  if (!ID2.test(id))
    throw new IntegrityError(`catalogue: ${path}.id ${JSON.stringify(id)} is not BP-NNNN`);
  const version = reqStr(v.version, `${path}.version`);
  if (!parseSemver(version))
    throw new IntegrityError(`catalogue: ${id}.version ${JSON.stringify(version)} is not semver`);
  const contentHash = reqStr(v.content_hash, `${path}.content_hash`);
  if (!HASH.test(contentHash))
    throw new IntegrityError(`catalogue: ${id}.content_hash is not sha256:<64 hex>`);
  if (!Array.isArray(v.sources))
    throw new IntegrityError(`catalogue: ${id}.sources must be an array`);
  const sources = v.sources.map((s, j) => parseSource(s, `${id}.sources[${j}]`));
  return {
    id,
    title: reqStr(v.title, `${path}.title`),
    description: reqStr(v.description, `${path}.description`),
    domain: reqStr(v.domain, `${path}.domain`),
    type: reqStr(v.type, `${path}.type`),
    roles: strArray(v.roles, `${path}.roles`),
    stage: strArray(v.stage, `${path}.stage`),
    status: reqStr(v.status, `${path}.status`),
    version,
    updated: reqStr(v.updated, `${path}.updated`),
    ...v.reviewed === undefined ? {} : { reviewed: reqStr(v.reviewed, `${path}.reviewed`) },
    review_by: reqStr(v.review_by, `${path}.review_by`),
    related: strArray(v.related, `${path}.related`),
    superseded_by: v.superseded_by == null ? null : reqStr(v.superseded_by, `${path}.superseded_by`),
    sources,
    slug: reqStr(v.slug, `${path}.slug`),
    content_hash: contentHash,
    domain_path: strArray(v.domain_path, `${path}.domain_path`),
    url: reqStr(v.url, `${path}.url`),
    md_url: reqStr(v.md_url, `${path}.md_url`),
    report_url: reqStr(v.report_url, `${path}.report_url`)
  };
}
function parseCatalog(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new NetworkError(`catalogue is not JSON: ${e.message}`);
  }
  if (!isObject(data))
    throw new IntegrityError("catalogue is not a JSON object");
  if (data.version !== 1)
    throw new ConfigError(`unsupported catalogue version ${JSON.stringify(data.version)}`);
  const taxonomy_version = reqStr(data.taxonomy_version, "taxonomy_version");
  const generated = reqStr(data.generated, "generated");
  if (!Array.isArray(data.practices))
    throw new IntegrityError("catalogue: practices must be an array");
  if (data.count !== data.practices.length) {
    throw new IntegrityError(`catalogue: count ${data.count} does not match ${data.practices.length} practices`);
  }
  const practices = data.practices.map((p, i) => parseEntry(p, i));
  const seen = new Set;
  for (const p of practices) {
    if (seen.has(p.id))
      throw new IntegrityError(`catalogue: duplicate practice ${p.id}`);
    seen.add(p.id);
  }
  return {
    version: 1,
    taxonomy_version,
    generated,
    ...data.base_url === undefined ? {} : { base_url: reqStr(data.base_url, "base_url") },
    count: practices.length,
    practices
  };
}
function parseDomainNode(v, path) {
  if (!isObject(v))
    throw new ConfigError(`taxonomy: ${path} must be an object`);
  const id = reqStr(v.id, `${path}.id`);
  if (!DOMAIN.test(id))
    throw new ConfigError(`taxonomy: ${path}.id ${JSON.stringify(id)} is not D.*`);
  const label = reqStr(v.label, `${path}.label`);
  const children = v.children === undefined ? [] : v.children;
  if (!Array.isArray(children))
    throw new ConfigError(`taxonomy: ${path}.children must be an array`);
  return { id, label, children: children.map((c, i) => parseDomainNode(c, `${path}.children[${i}]`)) };
}
function parseTaxonomy(raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    throw new ConfigError(`taxonomy is not JSON: ${e.message}`);
  }
  if (!isObject(data))
    throw new ConfigError("taxonomy is not a JSON object");
  const version = reqStr(data.version, "taxonomy.version");
  if (!Array.isArray(data.domains))
    throw new ConfigError("taxonomy.domains must be an array");
  const domains = data.domains.map((d, i) => parseDomainNode(d, `domains[${i}]`));
  const facets = {};
  if (data.facets !== undefined) {
    if (!isObject(data.facets))
      throw new ConfigError("taxonomy.facets must be an object");
    for (const [name, values] of Object.entries(data.facets)) {
      if (!Array.isArray(values))
        throw new ConfigError(`taxonomy.facets.${name} must be an array`);
      facets[name] = values.map((x, i) => {
        if (!isObject(x) || typeof x.id !== "string")
          throw new ConfigError(`taxonomy.facets.${name}[${i}] must have an id`);
        return { id: x.id };
      });
    }
  }
  return { version, domains, facets };
}
function flattenDomains(nodes) {
  return nodes.flatMap((n) => [n, ...flattenDomains(n.children)]);
}
function buildVocabulary(catalog, taxonomy) {
  const domains = new Set;
  const roles = new Set(["any"]);
  const stages = new Set;
  if (taxonomy) {
    for (const d of flattenDomains(taxonomy.domains))
      domains.add(d.id);
    for (const r of taxonomy.facets.role ?? [])
      roles.add(r.id);
    for (const s of taxonomy.facets.stage ?? [])
      stages.add(s.id);
  }
  for (const p of catalog.practices) {
    domains.add(p.domain);
    for (const r of p.roles)
      roles.add(r);
    for (const s of p.stage)
      stages.add(s);
  }
  if (!stages.size)
    for (const s of STAGES)
      stages.add(s);
  return { domains: [...domains].sort(), roles: [...roles].sort(), stages: [...stages].sort() };
}
async function loadCatalog(catalogUrl, transport) {
  const catalog = parseCatalog(await transport.get(catalogUrl, { maxBytes: 20 * 1024 * 1024 }));
  const warnings = [];
  let taxonomy = null;
  try {
    const taxonomyUrl = new URL("taxonomy.json", catalogUrl).href;
    taxonomy = parseTaxonomy(await transport.get(taxonomyUrl));
  } catch (e) {
    warnings.push(`taxonomy.json unavailable (${e.message}); filters are validated from the catalogue only`);
  }
  const byId = new Map(catalog.practices.map((p) => [p.id, p]));
  return { catalog, taxonomy, vocabulary: buildVocabulary(catalog, taxonomy), byId, catalogUrl, warnings };
}
function verifyPractice(raw, entry) {
  const practice = practiceFromMarkdown(raw);
  if (practice.id !== entry.id)
    throw new IntegrityError(`served ${practice.id} for ${entry.id}`);
  if (practice.version !== entry.version) {
    throw new IntegrityError(`${entry.id}: served version ${practice.version}, expected ${entry.version}`);
  }
  const hash = contentHash(practice);
  if (hash !== entry.content_hash) {
    throw new IntegrityError(`${entry.id}@${entry.version}: content hash ${hash} does not match the catalogue's ${entry.content_hash}`);
  }
  const rules = parseRules(raw);
  return { practice, rules, fileSha256: sha256Hex(raw), contentHash: hash };
}

// packages/cli/src/lib/manifest.ts
var ID3 = /^BP-\d{4}$/;
var DOMAIN2 = /^D(\.[A-Z]{2,4}){1,3}(\.\*)?$/;
var CHECK = /^(reviewer|(ci|lint|hook|test):.+)$/;
var STAGES2 = ["plan", "build", "verify", "operate"];
var POLICIES = ["auto", "pr", "manual"];
var MODES = ["enforce", "advise", "off"];
var CHANNELS = ["adopted", "include-draft"];
var isObject2 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function checkKeys(obj, allowed, path) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key))
      throw new ConfigError(`${path}: unknown key ${key}`);
  }
}
function oneOf(v, values, path) {
  if (typeof v !== "string" || !values.includes(v)) {
    throw new ConfigError(`${path} must be one of ${values.join(", ")}`);
  }
  return v;
}
function nonEmpty(v, path) {
  if (typeof v !== "string" || !v.trim())
    throw new ConfigError(`${path} must be a non-empty string`);
  return v;
}
function strArray2(v, path) {
  if (v === undefined)
    return [];
  if (!Array.isArray(v))
    throw new ConfigError(`${path} must be an array`);
  const out = v.map((x) => {
    if (typeof x !== "string")
      throw new ConfigError(`${path} must contain strings`);
    return x;
  });
  if (new Set(out).size !== out.length)
    throw new ConfigError(`${path} contains a duplicate`);
  return out;
}
function positiveInt(v, path) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) {
    throw new ConfigError(`${path} must be a positive integer`);
  }
  return v;
}
function intArray(v, path) {
  if (v === undefined)
    return [];
  if (!Array.isArray(v))
    throw new ConfigError(`${path} must be an array`);
  const out = v.map((x, i) => positiveInt(x, `${path}[${i}]`));
  if (new Set(out).size !== out.length)
    throw new ConfigError(`${path} contains a duplicate`);
  return out;
}
function parseBindings(v, path) {
  if (v === undefined)
    return [];
  if (!Array.isArray(v))
    throw new ConfigError(`${path} must be an array`);
  return v.map((b, i) => {
    const p = `${path}[${i}]`;
    if (!isObject2(b))
      throw new ConfigError(`${p} must be an inline table`);
    checkKeys(b, ["rule", "check"], p);
    const rule = positiveInt(b.rule, `${p}.rule`);
    if (typeof b.check !== "string" || !CHECK.test(b.check)) {
      throw new ConfigError(`${p}.check must be reviewer or ci|lint|hook|test:<name>`);
    }
    return { rule, check: b.check };
  });
}
function parsePracticeConfig(id, v) {
  const path = `practice."${id}"`;
  if (!isObject2(v))
    throw new ConfigError(`${path} must be a table`);
  checkKeys(v, ["mode", "reason", "tighten", "enforce"], path);
  const mode = v.mode === undefined ? "enforce" : oneOf(v.mode, MODES, `${path}.mode`);
  const reason = v.reason === undefined ? undefined : nonEmpty(v.reason, `${path}.reason`);
  if (mode === "off" && !reason)
    throw new ConfigError(`${path}.reason is required when mode = "off"`);
  const tighten = intArray(v.tighten, `${path}.tighten`);
  const enforce = parseBindings(v.enforce, `${path}.enforce`);
  return { mode, ...reason === undefined ? {} : { reason }, tighten, enforce };
}
function parseSelect(v) {
  if (v === undefined)
    return { domains: [], roles: [], stage: [], include: [], exclude: [] };
  if (!isObject2(v))
    throw new ConfigError("manifest.select must be a table");
  checkKeys(v, ["domains", "roles", "stage", "include", "exclude"], "select");
  const domains = strArray2(v.domains, "select.domains");
  for (const d of domains)
    if (!DOMAIN2.test(d))
      throw new ConfigError(`select.domains: ${d} is not a D.* filter`);
  const roles = strArray2(v.roles, "select.roles");
  for (const r of roles)
    if (!r.trim())
      throw new ConfigError("select.roles must contain non-empty strings");
  const stage = strArray2(v.stage, "select.stage");
  for (const s of stage) {
    if (!STAGES2.includes(s))
      throw new ConfigError(`select.stage: ${s} is not plan|build|verify|operate`);
  }
  const include = strArray2(v.include, "select.include");
  const exclude = strArray2(v.exclude, "select.exclude");
  for (const id of [...include, ...exclude]) {
    if (!ID3.test(id))
      throw new ConfigError(`select.include/exclude: ${id} is not BP-NNNN`);
  }
  return { domains, roles, stage, include, exclude };
}
function parseUpdate(v) {
  if (v === undefined)
    return { patch: "auto", minor: "pr", major: "manual" };
  if (!isObject2(v))
    throw new ConfigError("manifest.update must be a table");
  checkKeys(v, ["patch", "minor", "major"], "update");
  return {
    patch: v.patch === undefined ? "auto" : oneOf(v.patch, POLICIES, "update.patch"),
    minor: v.minor === undefined ? "pr" : oneOf(v.minor, POLICIES, "update.minor"),
    major: v.major === undefined ? "manual" : oneOf(v.major, POLICIES, "update.major")
  };
}
function parseRoles(v) {
  if (v === undefined)
    return {};
  if (!isObject2(v))
    throw new ConfigError("manifest.roles must be a table");
  const out = {};
  for (const [role, agents] of Object.entries(v)) {
    if (!role.trim())
      throw new ConfigError("roles: role name must be non-empty");
    out[role] = strArray2(agents, `roles.${role}`);
    if (!out[role].length)
      throw new ConfigError(`roles.${role} must name at least one agent`);
  }
  return out;
}
function parsePractices(v) {
  if (v === undefined)
    return {};
  if (!isObject2(v))
    throw new ConfigError("manifest.practice must be a table");
  const out = {};
  for (const [id, cfg] of Object.entries(v)) {
    if (!ID3.test(id))
      throw new ConfigError(`practice: ${id} is not BP-NNNN`);
    out[id] = parsePracticeConfig(id, cfg);
  }
  return out;
}
var ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
function validDay(s) {
  const m = ISO_DAY.exec(s);
  if (!m)
    return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}
function plusMonths(iso, months) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + months, d));
  if (dt.getUTCDate() !== d)
    dt.setUTCDate(0);
  return dt.toISOString().slice(0, 10);
}
function parseWaiver(v, i) {
  const path = `waiver[${i}]`;
  if (!isObject2(v))
    throw new ConfigError(`${path} must be a table`);
  checkKeys(v, ["practice", "rule", "reason", "expires", "approved_by"], path);
  if (typeof v.practice !== "string" || !ID3.test(v.practice)) {
    throw new ConfigError(`${path}.practice must be BP-NNNN`);
  }
  const rule = positiveInt(v.rule, `${path}.rule`);
  const reason = nonEmpty(v.reason, `${path}.reason`);
  if (typeof v.expires !== "string")
    throw new ConfigError(`${path}.expires: quote the date as "YYYY-MM-DD"`);
  if (!validDay(v.expires))
    throw new ConfigError(`${path}.expires must be a real YYYY-MM-DD date`);
  const approved_by = nonEmpty(v.approved_by, `${path}.approved_by`);
  return { practice: v.practice, rule, reason, expires: v.expires, approved_by };
}
function parseWaivers(v) {
  if (v === undefined)
    return [];
  if (!Array.isArray(v))
    throw new ConfigError("manifest.waiver must be an array of tables ([[waiver]])");
  const out = v.map((w, i) => parseWaiver(w, i));
  const seen = new Set;
  for (const w of out) {
    const key = `${w.practice}:${w.rule}`;
    if (seen.has(key))
      throw new ConfigError(`waiver: duplicate for ${w.practice} rule ${w.rule}`);
    seen.add(key);
  }
  return out;
}
function parseManifest(raw) {
  let data;
  try {
    data = Bun.TOML.parse(raw);
  } catch (e) {
    throw new ConfigError(`invalid TOML: ${e.message}`);
  }
  if (!isObject2(data))
    throw new ConfigError("manifest must be a TOML table");
  checkKeys(data, ["schema", "catalog", "channel", "select", "update", "roles", "practice", "waiver"], "manifest");
  if (data.schema !== 1)
    throw new ConfigError("manifest.schema must be 1");
  if (typeof data.catalog !== "string")
    throw new ConfigError("manifest.catalog must be a URL");
  let url;
  try {
    url = new URL(data.catalog);
  } catch {
    throw new ConfigError("manifest.catalog must be a URL");
  }
  if (!["https:", "http:", "file:"].includes(url.protocol)) {
    throw new ConfigError("manifest.catalog must be an http(s) or file URL");
  }
  const channel = data.channel === undefined ? "adopted" : oneOf(data.channel, CHANNELS, "manifest.channel");
  const select = parseSelect(data.select);
  const update = parseUpdate(data.update);
  const roles = parseRoles(data.roles);
  const practice = parsePractices(data.practice);
  const waiver = parseWaivers(data.waiver);
  const overlap = select.include.filter((id) => select.exclude.includes(id));
  if (overlap.length)
    throw new ConfigError(`select.include and select.exclude both name ${overlap.join(", ")}`);
  for (const id of select.exclude) {
    const cfg = practice[id];
    if (!cfg || cfg.mode !== "off" || !cfg.reason?.trim()) {
      throw new ConfigError(`select.exclude: ${id} needs [practice."${id}"] with mode = "off" and a reason`);
    }
  }
  return { schema: 1, catalog: data.catalog, channel, select, update, roles, practice, waiver };
}
function validateManifest(m, opts = {}) {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const limit = plusMonths(today, 12);
  for (const w of m.waiver) {
    if (w.expires <= today)
      throw new ConfigError(`waiver ${w.practice} rule ${w.rule} expired on ${w.expires}`);
    if (w.expires > limit) {
      throw new ConfigError(`waiver ${w.practice} rule ${w.rule} expires after ${limit}; the maximum is 12 months`);
    }
  }
}
var q = (s) => JSON.stringify(s);
var arr = (xs) => `[${xs.map(q).join(", ")}]`;
function writeManifest(m) {
  const lines = [
    "# agentpractices manifest \u2014 hand-edited intent. agentpractices.lock.json is generated; never edit it.",
    "",
    "schema = 1",
    `catalog = ${q(m.catalog)}`,
    `channel = ${q(m.channel)}`,
    '# "adopted" keeps draft practices out; "include-draft" lets the filters select them.'
  ];
  const select = [
    ["domains", m.select.domains],
    ["roles", m.select.roles],
    ["stage", m.select.stage],
    ["include", m.select.include],
    ["exclude", m.select.exclude]
  ];
  if (select.some(([, v]) => v.length)) {
    lines.push("", "[select]");
    for (const [key, value] of select)
      if (value.length)
        lines.push(`${key} = ${arr(value)}`);
  }
  lines.push("", "[update]");
  lines.push(`patch = ${q(m.update.patch)}`);
  lines.push(`minor = ${q(m.update.minor)}`);
  lines.push(`major = ${q(m.update.major)}`);
  const roleNames = Object.keys(m.roles).sort();
  if (roleNames.length) {
    lines.push("", "[roles]");
    for (const role of roleNames)
      lines.push(`${q(role)} = ${arr(m.roles[role])}`);
  }
  for (const id of Object.keys(m.practice).sort()) {
    const cfg = m.practice[id];
    lines.push("", `[practice.${q(id)}]`);
    lines.push(`mode = ${q(cfg.mode)}`);
    if (cfg.reason !== undefined)
      lines.push(`reason = ${q(cfg.reason)}`);
    if (cfg.tighten.length)
      lines.push(`tighten = [${[...cfg.tighten].sort((a, b) => a - b).join(", ")}]`);
    if (cfg.enforce.length) {
      const bindings = [...cfg.enforce].sort((a, b) => a.rule - b.rule || a.check.localeCompare(b.check));
      lines.push("enforce = [");
      for (const b of bindings)
        lines.push(`  { rule = ${b.rule}, check = ${q(b.check)} },`);
      lines.push("]");
    }
  }
  const waivers = [...m.waiver].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);
  for (const w of waivers) {
    lines.push("", "[[waiver]]");
    lines.push(`practice = ${q(w.practice)}`);
    lines.push(`rule = ${w.rule}`);
    lines.push(`reason = ${q(w.reason)}`);
    lines.push(`expires = ${q(w.expires)}`);
    lines.push(`approved_by = ${q(w.approved_by)}`);
  }
  return lines.join(`
`) + `
`;
}
function manifestSha256(raw) {
  return sha256Hex(raw);
}

// packages/cli/src/lib/output.ts
function writeJson(value) {
  process.stdout.write(JSON.stringify(value, null, 2) + `
`);
}
function writeLine(text) {
  process.stdout.write(text + `
`);
}
function writeError(err, json = false) {
  if (json) {
    process.stderr.write(JSON.stringify({ error: { kind: err.kind, message: err.message, exitCode: err.exitCode } }) + `
`);
    return;
  }
  process.stderr.write(`agentpractices: ${err.message}
`);
}

// packages/cli/src/lib/transport.ts
var PROTOCOLS = new Set(["http:", "https:", "file:"]);
function redact(url) {
  const copy = new URL(url.href);
  copy.username = "";
  copy.password = "";
  return copy.href;
}
function resolvePracticeUrl(mdUrl, catalogUrl) {
  const base = new URL(catalogUrl);
  let url;
  try {
    url = new URL(mdUrl, base);
  } catch {
    throw new ConfigError(`invalid md_url ${JSON.stringify(mdUrl)}`);
  }
  if (!PROTOCOLS.has(url.protocol))
    throw new ConfigError(`md_url ${mdUrl} must be http(s) or file`);
  if (url.username || url.password)
    throw new ConfigError("md_url must not carry credentials");
  if (url.origin !== base.origin)
    return new URL(url.pathname + url.search, base).href;
  return url.href;
}
async function withTimeout(promise, ms, url) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new NetworkError(`cannot reach ${url}: timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer)
      clearTimeout(timer);
  }
}
async function readCapped(res, cap, url) {
  const declared = res.headers.get("content-length");
  if (declared && Number(declared) > cap)
    throw new NetworkError(`${url}: response is larger than ${cap} bytes`);
  if (!res.body)
    return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder;
  let total = 0;
  let out = "";
  for (;; ) {
    const { done, value } = await reader.read();
    if (done)
      break;
    total += value.byteLength;
    if (total > cap) {
      await reader.cancel();
      throw new NetworkError(`${url}: response is larger than ${cap} bytes`);
    }
    out += decoder.decode(value, { stream: true });
  }
  out += decoder.decode();
  return out;
}
function createTransport(baseUrl, opts = {}) {
  const base = new URL(baseUrl);
  const timeoutMs = opts.timeoutMs ?? 30000;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const defaultMax = opts.maxBytes ?? 5 * 1024 * 1024;
  const quiet = opts.quiet ?? false;
  return {
    async get(url, callOpts = {}) {
      let current = new URL(url);
      const cap = callOpts.maxBytes ?? defaultMax;
      for (let hop = 0;hop < 4; hop++) {
        if (!PROTOCOLS.has(current.protocol))
          throw new NetworkError(`refusing ${current.href}: unsupported scheme`);
        if (current.username || current.password)
          throw new NetworkError(`refusing ${redact(current)}: credentials are not allowed`);
        if (current.origin !== base.origin)
          throw new NetworkError(`refusing ${current.href}: outside ${base.origin}`);
        if (!quiet)
          process.stderr.write(`agentpractices: fetching ${current.host || "file"}${current.pathname}
`);
        let res;
        try {
          res = await withTimeout(fetchImpl(current.href, { redirect: "manual", signal: AbortSignal.timeout(timeoutMs) }), timeoutMs, current.href);
        } catch (e) {
          if (e instanceof NetworkError)
            throw e;
          throw new NetworkError(`cannot reach ${current.href}: ${e.message}`);
        }
        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get("location");
          if (!location)
            throw new NetworkError(`cannot reach ${current.href}: HTTP ${res.status} without a Location header`);
          try {
            current = new URL(location, current);
          } catch {
            throw new NetworkError(`cannot reach ${current.href}: invalid redirect ${location}`);
          }
          continue;
        }
        if (!res.ok)
          throw new NetworkError(`cannot reach ${current.href}: HTTP ${res.status}`);
        try {
          return await readCapped(res, cap, current.href);
        } catch (e) {
          if (e instanceof NetworkError)
            throw e;
          throw new NetworkError(`cannot read ${current.href}: ${e.message}`);
        }
      }
      throw new NetworkError(`cannot reach ${url}: too many redirects`);
    }
  };
}

// packages/cli/src/lib/commands/commit.ts
import { existsSync as existsSync3, readFileSync as readFileSync3 } from "fs";
import { join as join4 } from "path";

// packages/cli/src/lib/fs.ts
import { renameSync, rmSync, writeFileSync } from "fs";
import { basename, dirname, join } from "path";
function writeAtomic(path, text) {
  const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`);
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw new IoError(`cannot write ${path}: ${e.message}`);
  }
}

// packages/cli/src/lib/lock.ts
import { existsSync as existsSync2, readFileSync as readFileSync2 } from "fs";
import { join as join3 } from "path";

// packages/cli/src/lib/vendored.ts
import {
  closeSync,
  constants,
  existsSync,
  fstatSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync as renameSync2,
  rmSync as rmSync2,
  writeFileSync as writeFileSync2
} from "fs";
import { join as join2 } from "path";
var ID4 = /^BP-\d{4}$/;
var VERSION = /^\d+\.\d+\.\d+$/;
var VENDORED = /^BP-\d{4}@\d+\.\d+\.\d+\.md$/;
var TEMP = /^\.BP-\d{4}@\d+\.\d+\.\d+\..*\.tmp$/;
function vendoredDir(root) {
  const dir = join2(root, ".agentpractices");
  if (existsSync(dir)) {
    const stat = lstatSync(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new IntegrityError("refusing .agentpractices: it is not a real directory");
    }
  }
  return dir;
}
function vendoredPath(id, version) {
  if (!ID4.test(id))
    throw new IntegrityError(`refusing practice id ${JSON.stringify(id)}`);
  if (!VERSION.test(version))
    throw new IntegrityError(`refusing version ${JSON.stringify(version)} for ${id}`);
  return `.agentpractices/${id}@${version}.md`;
}
function listVendored(root) {
  const dir = vendoredDir(root);
  if (!existsSync(dir))
    return [];
  return readdirSync(dir).filter((name) => VENDORED.test(name)).sort();
}
function verifyVendoredSemantics(id, p, raw) {
  const practice = practiceFromMarkdown(raw);
  if (practice.id !== id || practice.version !== p.version) {
    throw new IntegrityError(`${id}: bytes say ${practice.id}@${practice.version}, expected ${id}@${p.version}`);
  }
  const hash = contentHash(practice);
  if (hash !== p.content_hash)
    throw new IntegrityError(`${id}: content hash ${hash} does not match the lock's ${p.content_hash}`);
  const rules = parseRules(raw);
  if (JSON.stringify(rules) !== JSON.stringify(p.rules)) {
    throw new IntegrityError(`${id}: rules parsed from the bytes do not match the lock`);
  }
}
function verifyVendoredBytes(id, p, raw) {
  verifyVendoredSemantics(id, p, raw);
  const sha = sha256Hex(raw);
  if (sha !== p.file_sha256)
    throw new IntegrityError(`${id}: file hash ${sha} does not match the lock's ${p.file_sha256}`);
}
async function readVendored(root, lock, id) {
  const p = lock.practices[id];
  if (!p)
    throw new IntegrityError(`lock has no practice ${id}`);
  vendoredDir(root);
  const expected = vendoredPath(id, p.version);
  if (p.vendored !== expected)
    throw new IntegrityError(`${id}: lock says vendored ${p.vendored}, expected ${expected}`);
  const path = join2(root, expected);
  let fd;
  try {
    fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch {
    throw new IntegrityError(`${id}: vendored file ${expected} is missing or is not a regular file`);
  }
  try {
    if (!fstatSync(fd).isFile())
      throw new IntegrityError(`${id}: ${expected} is not a regular file`);
    const raw = readFileSync(fd, "utf8");
    verifyVendoredBytes(id, p, raw);
    return raw;
  } finally {
    closeSync(fd);
  }
}
async function writeVendored(root, id, version, raw) {
  const rel = vendoredPath(id, version);
  const dir = join2(root, ".agentpractices");
  try {
    mkdirSync(dir, { recursive: true });
  } catch (e) {
    throw new IoError(`cannot create .agentpractices: ${e.message}`);
  }
  vendoredDir(root);
  const path = join2(root, rel);
  if (existsSync(path) && lstatSync(path).isSymbolicLink())
    throw new IntegrityError(`${id}: refusing to write through ${rel}`);
  const tmp = join2(dir, `.${id}@${version}.${process.pid}.${Math.random().toString(16).slice(2)}.tmp`);
  try {
    writeFileSync2(tmp, raw);
    renameSync2(tmp, path);
  } catch (e) {
    rmSync2(tmp, { force: true });
    throw new IoError(`cannot write ${rel}: ${e.message}`);
  }
}
async function pruneVendored(root, lock) {
  const dir = vendoredDir(root);
  if (!existsSync(dir))
    return [];
  const keep = new Set(Object.values(lock.practices).map((p) => p.vendored.split("/").pop()));
  const deleted = [];
  for (const name of readdirSync(dir)) {
    const stale = TEMP.test(name) || VENDORED.test(name) && !keep.has(name);
    if (!stale)
      continue;
    rmSync2(join2(dir, name), { force: true });
    deleted.push(`.agentpractices/${name}`);
  }
  return deleted;
}

// packages/cli/src/lib/lock.ts
var ID5 = /^BP-\d{4}$/;
var HASH2 = /^sha256:[0-9a-f]{64}$/;
var HEX = /^[0-9a-f]{64}$/;
var SEMVER2 = /^\d+\.\d+\.\d+$/;
var KEYWORDS = ["MUST", "SHOULD", "MAY"];
var MODES2 = ["enforce", "advise", "off"];
var isObject3 = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function reqStr2(v, path) {
  if (typeof v !== "string")
    throw new ConfigError(`lock: ${path} must be a string`);
  return v;
}
function reqInt(v, path) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1)
    throw new ConfigError(`lock: ${path} must be a positive integer`);
  return v;
}
function strArray3(v, path) {
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string"))
    throw new ConfigError(`lock: ${path} must be an array of strings`);
  return v;
}
function validateLockedPractice(id, v) {
  const path = `practices.${id}`;
  if (!isObject3(v))
    throw new ConfigError(`lock: ${path} must be an object`);
  const version = reqStr2(v.version, `${path}.version`);
  if (!SEMVER2.test(version))
    throw new ConfigError(`lock: ${path}.version is not semver`);
  const content_hash = reqStr2(v.content_hash, `${path}.content_hash`);
  if (!HASH2.test(content_hash))
    throw new ConfigError(`lock: ${path}.content_hash is not sha256:<64 hex>`);
  const file_sha256 = reqStr2(v.file_sha256, `${path}.file_sha256`);
  if (!HEX.test(file_sha256))
    throw new ConfigError(`lock: ${path}.file_sha256 is not 64 hex`);
  const vendored = reqStr2(v.vendored, `${path}.vendored`);
  if (vendored !== vendoredPath(id, version)) {
    throw new IntegrityError(`lock: ${path}.vendored is ${vendored}; expected ${vendoredPath(id, version)}`);
  }
  if (!Array.isArray(v.rules))
    throw new ConfigError(`lock: ${path}.rules must be an array`);
  const rules = v.rules.map((r, i) => {
    if (!isObject3(r))
      throw new ConfigError(`lock: ${path}.rules[${i}] must be an object`);
    const n = reqInt(r.n, `${path}.rules[${i}].n`);
    const keyword = reqStr2(r.keyword, `${path}.rules[${i}].keyword`);
    if (!KEYWORDS.includes(keyword))
      throw new ConfigError(`lock: ${path}.rules[${i}].keyword is not MUST|SHOULD|MAY`);
    if (n !== i + 1)
      throw new ConfigError(`lock: ${path}.rules are not sequential from 1`);
    return { n, keyword };
  });
  if (!Array.isArray(v.tighten) || v.tighten.some((x) => typeof x !== "number" || !Number.isInteger(x) || x < 1)) {
    throw new ConfigError(`lock: ${path}.tighten must be an array of positive integers`);
  }
  if (!Array.isArray(v.enforce))
    throw new ConfigError(`lock: ${path}.enforce must be an array`);
  const enforce = v.enforce.map((b, i) => {
    if (!isObject3(b))
      throw new ConfigError(`lock: ${path}.enforce[${i}] must be an object`);
    return { rule: reqInt(b.rule, `${path}.enforce[${i}].rule`), check: reqStr2(b.check, `${path}.enforce[${i}].check`) };
  });
  const mode = reqStr2(v.mode, `${path}.mode`);
  if (!MODES2.includes(mode))
    throw new ConfigError(`lock: ${path}.mode is not enforce|advise|off`);
  return {
    version,
    status: reqStr2(v.status, `${path}.status`),
    content_hash,
    file_sha256,
    vendored,
    md_url: reqStr2(v.md_url, `${path}.md_url`),
    domain: reqStr2(v.domain, `${path}.domain`),
    roles: strArray3(v.roles, `${path}.roles`),
    stage: strArray3(v.stage, `${path}.stage`),
    review_by: reqStr2(v.review_by, `${path}.review_by`),
    rules,
    mode,
    tighten: v.tighten,
    enforce,
    selected_by: strArray3(v.selected_by, `${path}.selected_by`)
  };
}
function validateWaiver(v, i) {
  const path = `waivers[${i}]`;
  if (!isObject3(v))
    throw new ConfigError(`lock: ${path} must be an object`);
  const practice = reqStr2(v.practice, `${path}.practice`);
  if (!ID5.test(practice))
    throw new ConfigError(`lock: ${path}.practice is not BP-NNNN`);
  const rule = reqInt(v.rule, `${path}.rule`);
  return {
    practice,
    rule,
    reason: reqStr2(v.reason, `${path}.reason`),
    expires: reqStr2(v.expires, `${path}.expires`),
    approved_by: reqStr2(v.approved_by, `${path}.approved_by`)
  };
}
function validateLock(v) {
  if (!isObject3(v))
    throw new ConfigError("lock: the file is not a JSON object");
  if (v.lockfileVersion !== 1)
    throw new ConfigError("lock: lockfileVersion must be 1");
  const manifest_sha256 = reqStr2(v.manifest_sha256, "manifest_sha256");
  if (!HEX.test(manifest_sha256))
    throw new ConfigError("lock: manifest_sha256 is not 64 hex");
  if (!isObject3(v.catalog))
    throw new ConfigError("lock: catalog must be an object");
  const catalog = {
    url: reqStr2(v.catalog.url, "catalog.url"),
    version: v.catalog.version,
    taxonomy_version: reqStr2(v.catalog.taxonomy_version, "catalog.taxonomy_version"),
    generated: reqStr2(v.catalog.generated, "catalog.generated")
  };
  if (catalog.version !== 1)
    throw new ConfigError("lock: catalog.version must be 1");
  if (!isObject3(v.practices))
    throw new ConfigError("lock: practices must be an object");
  const practices = {};
  for (const [id, p] of Object.entries(v.practices)) {
    if (!ID5.test(id))
      throw new ConfigError(`lock: practice id ${JSON.stringify(id)} is not BP-NNNN`);
    practices[id] = validateLockedPractice(id, p);
  }
  if (!Array.isArray(v.waivers))
    throw new ConfigError("lock: waivers must be an array");
  const waivers = v.waivers.map((w, i) => validateWaiver(w, i));
  return { lockfileVersion: 1, manifest_sha256, catalog, practices, waivers };
}
async function readLock(root) {
  const path = join3(root, "agentpractices.lock.json");
  if (!existsSync2(path))
    return null;
  let data;
  try {
    data = JSON.parse(readFileSync2(path, "utf8"));
  } catch (e) {
    throw new ConfigError(`lock: invalid JSON: ${e.message}`);
  }
  return validateLock(data);
}
function serializeLock(lock) {
  return canonicalJson(lock);
}
function locksEqual(a, b, opts = {}) {
  const norm = (l) => {
    const copy = JSON.parse(JSON.stringify(l));
    if (opts.ignoreCatalogMetadata) {
      delete copy.catalog.generated;
      delete copy.catalog.taxonomy_version;
    }
    return serializeLock(copy);
  };
  return norm(a) === norm(b);
}
async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;; ) {
      const i = next++;
      if (i >= items.length)
        return;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}
function invalidateMajor(m, id) {
  const cfg = m.practice[id];
  const dropped = m.waiver.filter((w) => w.practice === id);
  const tightened = cfg?.tighten.length ?? 0;
  const bound = cfg?.enforce.length ?? 0;
  if (!tightened && !bound && !dropped.length)
    return { manifest: m, changed: false, tightened: 0, bound: 0, waivers: 0 };
  const practice = { ...m.practice };
  if (cfg)
    practice[id] = { ...cfg, tighten: [], enforce: [] };
  return {
    manifest: { ...m, practice, waiver: m.waiver.filter((w) => w.practice !== id) },
    changed: true,
    tightened,
    bound,
    waivers: dropped.length
  };
}
async function planLock(opts) {
  const { root, catalog, resolution, existing, transport } = opts;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  let manifest = opts.manifest;
  let manifestChanged = false;
  const warnings = [...resolution.warnings];
  const added = [];
  const upgraded = [];
  const kept = [];
  const fetched = new Map;
  const removed = existing ? Object.keys(existing.practices).filter((id) => !resolution.practices.some((p) => p.entry.id === id)) : [];
  const jobs = [];
  for (const res of resolution.practices) {
    const entry = res.entry;
    const ex = existing?.practices[entry.id];
    if (!ex) {
      jobs.push({ res, mode: "fetch" });
      continue;
    }
    const level = semverLevel(ex.version, entry.version);
    if (level === "older") {
      throw new IntegrityError(`${entry.id}: catalogue version ${entry.version} is older than the locked ${ex.version}`);
    }
    const canUpgrade = opts.upgrade && (!opts.upgradePractice || opts.upgradePractice === entry.id);
    if (level !== "none" && canUpgrade) {
      const policy = opts.manifest.update[level];
      const policyAllows = policy === "auto" || policy === "pr";
      if (level === "major" && !policyAllows && !opts.allowMajor) {
        throw new StaleError(`${entry.id}: ${ex.version} -> ${entry.version} is a major change; pass --allow major`);
      }
      if (level !== "major" && !policyAllows) {
        warnings.push(`${entry.id}: ${level} update ${ex.version} -> ${entry.version} skipped; policy ${policy}`);
      } else {
        jobs.push({ res, mode: "fetch", existing: ex, level });
        continue;
      }
    }
    if (level === "none" && entry.content_hash !== ex.content_hash) {
      throw new IntegrityError(`${entry.id}@${entry.version}: catalogue content hash changed under an unchanged version`);
    }
    if (level === "none") {
      const expectedUrl = resolvePracticeUrl(entry.md_url, catalog.catalogUrl);
      if (ex.md_url !== expectedUrl) {
        throw new IntegrityError(`${entry.id}@${entry.version}: lock md_url ${ex.md_url} does not match the catalogue's ${expectedUrl}`);
      }
    }
    try {
      await readVendored(root, existing, entry.id);
      jobs.push({ res, mode: "keep", existing: ex, level });
    } catch {
      if (level !== "none") {
        throw new IntegrityError(`${entry.id}@${ex.version}: vendored file is missing or corrupt and the catalogue only serves ${entry.version}`);
      }
      jobs.push({ res, mode: "fetch", existing: ex, level: "none" });
    }
  }
  const toFetch = jobs.filter((j) => j.mode === "fetch");
  const fetchedResults = await mapPool(toFetch, 8, async (job) => {
    const entry = job.res.entry;
    const url = resolvePracticeUrl(entry.md_url, catalog.catalogUrl);
    const raw = await transport.get(url);
    const verified = verifyPractice(raw, entry);
    return { job, url, raw, verified };
  });
  const fetchedById = new Map(fetchedResults.map((f) => [f.job.res.entry.id, f]));
  const entries = {};
  for (const job of jobs) {
    const res = job.res;
    const entry = res.entry;
    const id = entry.id;
    if (job.mode === "keep" && job.existing) {
      const ex = job.existing;
      entries[id] = {
        ...ex,
        ...job.level === "none" ? { status: entry.status, domain: entry.domain, roles: entry.roles, stage: entry.stage, review_by: entry.review_by } : {},
        mode: res.mode,
        tighten: res.tighten,
        enforce: res.enforce,
        selected_by: res.selectedBy
      };
      kept.push(id);
      continue;
    }
    const f = fetchedById.get(id);
    if (!f)
      throw new Error(`planLock: ${id} was not fetched`);
    let tighten = res.tighten;
    let enforce = res.enforce;
    if (job.existing && job.level === "major") {
      const invalidation = invalidateMajor(manifest, id);
      manifest = invalidation.manifest;
      manifestChanged = manifestChanged || invalidation.changed;
      if (invalidation.changed) {
        tighten = [];
        enforce = [];
        warnings.push(`major upgrade of ${id} removed ${invalidation.tightened} tighten entries, ${invalidation.bound} bindings and ${invalidation.waivers} waivers; re-confirm them`);
      }
      upgraded.push(id);
    } else if (job.existing) {
      if (job.level === "none")
        kept.push(id);
      else
        upgraded.push(id);
    } else {
      added.push(id);
    }
    entries[id] = {
      version: entry.version,
      status: entry.status,
      content_hash: entry.content_hash,
      file_sha256: f.verified.fileSha256,
      vendored: vendoredPath(id, entry.version),
      md_url: f.url,
      domain: entry.domain,
      roles: entry.roles,
      stage: entry.stage,
      review_by: entry.review_by,
      rules: f.verified.rules,
      mode: res.mode,
      tighten,
      enforce,
      selected_by: res.selectedBy
    };
    fetched.set(id, { raw: f.raw });
  }
  for (const [id, p] of Object.entries(entries)) {
    for (const n of p.tighten) {
      const rule = p.rules.find((r) => r.n === n);
      if (!rule)
        throw new ConfigError(`${id}: tighten names missing rule ${n}`);
      if (rule.keyword !== "SHOULD")
        throw new ConfigError(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
    }
    for (const b of p.enforce) {
      if (!p.rules.some((r) => r.n === b.rule))
        throw new ConfigError(`${id}: binding names missing rule ${b.rule}`);
    }
  }
  for (const w of manifest.waiver) {
    const p = entries[w.practice];
    if (!p)
      throw new ConfigError(`waiver names ${w.practice}, which is not selected`);
    const rule = p.rules.find((r) => r.n === w.rule);
    if (!rule)
      throw new ConfigError(`waiver for ${w.practice} names missing rule ${w.rule}`);
    if (rule.keyword !== "MUST")
      throw new ConfigError(`waiver for ${w.practice} rule ${w.rule} is ${rule.keyword}, not MUST`);
  }
  validateManifest(manifest, { today });
  const proposedRaw = manifestChanged ? writeManifest(manifest) : opts.manifestRaw;
  const practices = {};
  for (const id of Object.keys(entries).sort())
    practices[id] = entries[id];
  const waivers = [...manifest.waiver].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);
  const identity = (ps) => Object.entries(ps).map(([id, p]) => `${id}@${p.version}@${p.content_hash}`).sort().join(`
`);
  const preserve = !!existing && existing.catalog.url === catalog.catalogUrl && identity(existing.practices) === identity(practices);
  const lock = {
    lockfileVersion: 1,
    manifest_sha256: manifestSha256(proposedRaw),
    catalog: {
      url: catalog.catalogUrl,
      version: catalog.catalog.version,
      taxonomy_version: preserve ? existing.catalog.taxonomy_version : catalog.catalog.taxonomy_version,
      generated: preserve ? existing.catalog.generated : catalog.catalog.generated
    },
    practices,
    waivers
  };
  const changed = !existing || !locksEqual(lock, existing);
  const referenced = new Set(Object.values(practices).map((p) => p.vendored.split("/").pop()));
  const prune = listVendored(root).filter((name) => !referenced.has(name)).map((name) => `.agentpractices/${name}`);
  return {
    lock,
    changed,
    added,
    removed,
    upgraded,
    kept,
    fetched,
    prune,
    manifest,
    manifestRaw: proposedRaw,
    manifestChanged,
    warnings
  };
}
async function applyLock(plan, root, hooks = {}) {
  const write = hooks.writeVendored ?? writeVendored;
  const prune = hooks.pruneVendored ?? pruneVendored;
  const warnings = [...plan.warnings];
  const deleted = [];
  const toWrite = [...plan.fetched.entries()];
  if (!plan.changed && toWrite.length === 0 && plan.prune.length === 0) {
    return { changed: false, added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept, fetched: [], deleted, warnings };
  }
  for (const [id, f] of toWrite)
    await write(root, id, plan.lock.practices[id].version, f.raw);
  if (plan.changed)
    writeAtomic(join3(root, "agentpractices.lock.json"), serializeLock(plan.lock));
  try {
    deleted.push(...await prune(root, plan.lock));
  } catch (e) {
    warnings.push(`prune failed: ${e.message}; extra vendored files remain`);
  }
  return {
    changed: plan.changed,
    added: plan.added,
    removed: plan.removed,
    upgraded: plan.upgraded,
    kept: plan.kept,
    fetched: [...plan.fetched.keys()],
    deleted,
    warnings
  };
}

// packages/cli/src/lib/resolve.ts
var domainMatches = (domain, filter) => {
  if (filter.endsWith(".*")) {
    const base = filter.slice(0, -2);
    return domain === base || domain.startsWith(base + ".");
  }
  return domain === filter;
};
var roleMatches = (roles, filter) => roles.includes(filter) || roles.includes("any");
var stageMatches = (stages, filters) => filters.length === 0 || stages.some((s) => filters.includes(s));
var rank = (reason) => reason === "explicit" ? 0 : reason.startsWith("superseded:") ? 1 : reason.startsWith("domain:") ? 2 : 3;
var ordered = (reasons) => [...new Set(reasons)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
function follow(start, cat, explicit, channel, warnings) {
  const chain = [];
  let current = start;
  const seen = new Set([current.id]);
  while (current.status === "deprecated") {
    const nextId = current.superseded_by;
    if (!nextId) {
      if (explicit)
        throw new ConfigError(`${current.id} is deprecated with no successor`);
      warnings.push(`${current.id} is deprecated with no successor; dropped`);
      return null;
    }
    const next = cat.byId.get(nextId);
    if (!next)
      throw new ConfigError(`${current.id} is deprecated but its successor ${nextId} is not in the catalogue`);
    if (seen.has(next.id))
      throw new ConfigError(`supersession cycle: ${[...seen, next.id].join(" -> ")}`);
    seen.add(next.id);
    chain.push({ from: current.id, to: next.id });
    current = next;
  }
  if (current.status === "draft" && channel !== "include-draft") {
    warnings.push(`${start.id} supersedes to ${current.id}, which is draft; kept because ${start.id} is deprecated`);
  }
  if (current.status !== "adopted" && current.status !== "draft") {
    throw new ConfigError(`${current.id}: unknown catalogue status ${current.status}`);
  }
  return { final: current, chain };
}
function resolveSelection(m, cat) {
  const warnings = [...cat.warnings];
  const superseded = [];
  const supersededSeen = new Set;
  const recordChain = (chain) => {
    for (const hop of chain) {
      const key = `${hop.from}->${hop.to}`;
      if (supersededSeen.has(key))
        continue;
      supersededSeen.add(key);
      superseded.push(hop);
    }
  };
  const excludedMap = new Map;
  const selected = new Map;
  const domainKnown = (base) => cat.vocabulary.domains.includes(base) || cat.vocabulary.domains.some((d) => d.startsWith(base + "."));
  for (const filter of m.select.domains) {
    const base = filter.endsWith(".*") ? filter.slice(0, -2) : filter;
    if (!domainKnown(base))
      throw new ConfigError(`select.domains: unknown domain ${base}`);
  }
  for (const role of m.select.roles) {
    if (!cat.vocabulary.roles.includes(role))
      throw new ConfigError(`select.roles: unknown role ${role}`);
  }
  for (const stage of m.select.stage) {
    if (!cat.vocabulary.stages.includes(stage))
      throw new ConfigError(`select.stage: unknown stage ${stage}`);
  }
  for (const id of m.select.include) {
    if (!cat.byId.has(id))
      throw new ConfigError(`select.include: ${id} is not in the catalogue`);
    if (m.practice[id]?.mode === "off")
      throw new ConfigError(`select.include names ${id}, but its practice table is mode = "off"`);
  }
  for (const id of m.select.exclude) {
    if (!cat.byId.has(id))
      throw new ConfigError(`select.exclude: ${id} is not in the catalogue`);
  }
  for (const [id, cfg] of Object.entries(m.practice)) {
    if (!cat.byId.has(id))
      throw new ConfigError(`practice."${id}": ${id} is not in the catalogue`);
    if (cfg.mode === "off")
      excludedMap.set(id, cfg.reason ?? "");
  }
  for (const id of m.select.exclude) {
    const cfg = m.practice[id];
    if (!cfg || cfg.mode !== "off" || !cfg.reason?.trim()) {
      throw new ConfigError(`select.exclude: ${id} needs [practice."${id}"] with mode = "off" and a reason`);
    }
    excludedMap.set(id, cfg.reason);
  }
  for (const role of Object.keys(m.roles)) {
    if (!cat.vocabulary.roles.includes(role))
      throw new ConfigError(`roles: unknown catalogue role ${role}`);
  }
  const add = (entry, reasons) => {
    const current = selected.get(entry.id);
    if (current) {
      for (const reason of reasons)
        current.reasons.add(reason);
      return;
    }
    selected.set(entry.id, { entry, reasons: new Set(reasons) });
  };
  const reasonsFor = (entry, explicit) => {
    const reasons = [];
    if (explicit)
      reasons.push("explicit");
    if (m.select.domains.length) {
      for (const filter of m.select.domains)
        if (domainMatches(entry.domain, filter))
          reasons.push(`domain:${filter}`);
    } else {
      reasons.push("all");
    }
    return reasons;
  };
  const matches = (entry) => {
    const domainOk = m.select.domains.length === 0 || m.select.domains.some((f) => domainMatches(entry.domain, f));
    const roleOk = m.select.roles.length === 0 || m.select.roles.some((r) => roleMatches(entry.roles, r));
    const stageOk = m.select.stage.length === 0 || stageMatches(entry.stage, m.select.stage);
    return domainOk && roleOk && stageOk;
  };
  for (const entry of cat.catalog.practices) {
    if (excludedMap.has(entry.id))
      continue;
    const explicit = m.select.include.includes(entry.id);
    if (!explicit && !matches(entry))
      continue;
    if (entry.status === "deprecated") {
      const followed = follow(entry, cat, explicit, m.channel, warnings);
      if (!followed)
        continue;
      recordChain(followed.chain);
      if (excludedMap.has(followed.final.id)) {
        warnings.push(`${entry.id} supersedes to ${followed.final.id}, which is excluded; dropped`);
        continue;
      }
      add(followed.final, [...reasonsFor(entry, explicit), `superseded:${entry.id}`]);
      continue;
    }
    if (entry.status === "draft" && !explicit && m.channel !== "include-draft")
      continue;
    if (entry.status !== "adopted" && entry.status !== "draft") {
      throw new ConfigError(`${entry.id}: unknown catalogue status ${entry.status}`);
    }
    add(entry, reasonsFor(entry, explicit));
  }
  for (const [id, cfg] of Object.entries(m.practice)) {
    if (cfg.mode === "off")
      continue;
    if (!selected.has(id))
      warnings.push(`practice."${id}": configuration is present but the practice is not selected`);
  }
  const practices = [...selected.values()].map(({ entry, reasons }) => {
    const cfg = m.practice[entry.id];
    return {
      entry,
      selectedBy: ordered(reasons),
      mode: (cfg?.mode === "off" ? "enforce" : cfg?.mode) ?? "enforce",
      tighten: cfg?.tighten ?? [],
      enforce: cfg?.enforce ?? []
    };
  }).sort((a, b) => a.entry.id.localeCompare(b.entry.id));
  const excluded = [...excludedMap.entries()].map(([id, reason]) => ({ id, reason })).sort((a, b) => a.id.localeCompare(b.id));
  return { practices, excluded, warnings, superseded };
}

// packages/cli/src/lib/commands/commit.ts
async function commitManifestChange(opts) {
  const transport = createTransport(opts.manifest.catalog, {
    timeoutMs: opts.timeoutMs,
    quiet: opts.quiet || opts.json
  });
  const catalog = await loadCatalog(opts.manifest.catalog, transport);
  const resolution = resolveSelection(opts.manifest, catalog);
  const existing = await readLock(opts.root);
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const plan = await planLock({
    root: opts.root,
    manifest: opts.manifest,
    manifestRaw: opts.manifestRaw,
    catalog,
    resolution,
    existing,
    transport,
    upgrade: false,
    allowMajor: false,
    today
  });
  if (opts.dryRun)
    return { plan, result: null };
  const manifestPath = join4(opts.root, "agentpractices.toml");
  const original = existsSync3(manifestPath) ? readFileSync3(manifestPath, "utf8") : "";
  const rawToWrite = plan.manifestChanged ? plan.manifestRaw : opts.manifestRaw;
  writeAtomic(manifestPath, rawToWrite);
  try {
    const result = await applyLock(plan, opts.root);
    return { plan, result };
  } catch (e) {
    if (original)
      writeAtomic(manifestPath, original);
    throw e;
  }
}

// packages/cli/src/lib/commands/add.ts
var ID6 = /^BP-\d{4}$/;
var CHECK2 = /^(reviewer|(ci|lint|hook|test):.+)$/;
function parseBinding(raw) {
  const m = /^(\d+)=(.+)$/.exec(raw);
  if (!m)
    throw new UsageError(`--bind needs <rule>=<check>, got ${raw}`);
  const rule = Number(m[1]);
  if (!Number.isInteger(rule) || rule < 1)
    throw new UsageError(`--bind rule must be a positive integer, got ${m[1]}`);
  if (!CHECK2.test(m[2]))
    throw new ConfigError(`--bind check must be reviewer or ci|lint|hook|test:<name>, got ${m[2]}`);
  return { rule, check: m[2] };
}
async function runAdd(parsed) {
  const { globals, flags, positionals } = parsed;
  const ids = [...new Set(positionals)];
  const domains = flags.get("domain") ?? [];
  const roles = flags.get("role") ?? [];
  const stages = flags.get("stage") ?? [];
  const mode = flags.get("mode")?.[0];
  const bindings = (flags.get("bind") ?? []).map(parseBinding);
  if (!ids.length && !domains.length && !roles.length && !stages.length) {
    throw new UsageError("add needs one or more BP-NNNN ids or --domain/--role/--stage");
  }
  if ((mode || bindings.length) && !ids.length) {
    throw new UsageError("--mode and --bind need one or more BP-NNNN ids");
  }
  if (mode && !["enforce", "advise"].includes(mode)) {
    throw new UsageError("--mode must be enforce or advise; use remove to turn a practice off");
  }
  for (const id of ids)
    if (!ID6.test(id))
      throw new UsageError(`${id} is not BP-NNNN`);
  const manifestPath = join5(globals.root, "agentpractices.toml");
  if (!existsSync4(manifestPath))
    throw new ConfigError("no agentpractices.toml; run `agentpractices init` first");
  const originalRaw = readFileSync4(manifestPath, "utf8");
  const current = parseManifest(originalRaw);
  for (const id of ids) {
    if (current.select.exclude.includes(id))
      throw new ConfigError(`${id} is excluded; remove it from exclude first`);
    if (current.practice[id]?.mode === "off")
      throw new ConfigError(`${id} has mode = "off"; use remove or edit the manifest`);
  }
  if (mode || bindings.length) {
    const transport = createTransport(current.catalog, {
      timeoutMs: globals.timeoutMs,
      quiet: globals.quiet || globals.json
    });
    const catalog = await loadCatalog(current.catalog, transport);
    for (const id of ids) {
      let entry = catalog.byId.get(id);
      const seen = new Set;
      while (entry?.status === "deprecated" && entry.superseded_by && !seen.has(entry.id)) {
        seen.add(entry.id);
        entry = catalog.byId.get(entry.superseded_by);
      }
      if (entry && entry.id !== id) {
        throw new ConfigError(`${id} is deprecated; configure its successor ${entry.id} instead`);
      }
    }
  }
  const next = JSON.parse(JSON.stringify(current));
  for (const d of domains)
    if (!next.select.domains.includes(d))
      next.select.domains.push(d);
  for (const r of roles)
    if (!next.select.roles.includes(r))
      next.select.roles.push(r);
  for (const s of stages)
    if (!next.select.stage.includes(s))
      next.select.stage.push(s);
  for (const id of ids) {
    if (!next.select.include.includes(id))
      next.select.include.push(id);
    if (!mode && !bindings.length && !next.practice[id])
      continue;
    const cfg = next.practice[id] ?? { mode: "enforce", tighten: [], enforce: [] };
    if (mode)
      cfg.mode = mode;
    for (const b of bindings) {
      if (!cfg.enforce.some((x) => x.rule === b.rule && x.check === b.check))
        cfg.enforce.push(b);
    }
    next.practice[id] = cfg;
  }
  const manifestRaw = writeManifest(next);
  const manifestChanged = manifestRaw !== originalRaw;
  const { plan, result } = await commitManifestChange({
    root: globals.root,
    manifest: next,
    manifestRaw,
    dryRun: globals.dryRun,
    quiet: globals.quiet,
    json: globals.json,
    timeoutMs: globals.timeoutMs
  });
  if (globals.json) {
    writeJson({
      command: "add",
      added: ids,
      newlySelected: plan.added,
      manifestChanged,
      lock: { added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept },
      dryRun: globals.dryRun
    });
  } else if (!globals.quiet) {
    const filterBits = [
      ...domains.map((d) => `domain ${d}`),
      ...roles.map((r) => `role ${r}`),
      ...stages.map((s) => `stage ${s}`)
    ];
    const what = [...ids, ...filterBits].join(", ");
    writeLine(`added ${what}; ${plan.added.length} newly selected (${Object.keys(plan.lock.practices).length} practices)`);
  }
  for (const w of result ? result.warnings : plan.warnings)
    process.stderr.write(`agentpractices: warning: ${w}
`);
  return 0;
}

// packages/cli/src/lib/commands/check.ts
import { existsSync as existsSync5, readFileSync as readFileSync5 } from "fs";
import { join as join6 } from "path";
async function check(opts) {
  const problems = [];
  const add = (severity, code, message) => problems.push({ code, severity, message });
  const root = opts.root;
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const manifestPath = join6(root, "agentpractices.toml");
  const lockPath = join6(root, "agentpractices.lock.json");
  let manifest = null;
  let manifestRaw = "";
  if (!existsSync5(manifestPath)) {
    add("config", "E_NO_MANIFEST", "no agentpractices.toml; run `agentpractices init`");
  } else {
    try {
      manifestRaw = readFileSync5(manifestPath, "utf8");
      manifest = parseManifest(manifestRaw);
      validateManifest(manifest, { today });
    } catch (e) {
      if (e instanceof CliError)
        add("config", "E_MANIFEST", e.message);
      else
        throw e;
    }
  }
  let lock = null;
  if (!existsSync5(lockPath)) {
    add("stale", "E_NO_LOCK", "no agentpractices.lock.json; run `agentpractices lock`");
  } else {
    try {
      lock = await readLock(root);
    } catch (e) {
      if (e instanceof CliError)
        add(e.exitCode === 3 ? "integrity" : "config", "E_LOCK", e.message);
      else
        throw e;
    }
  }
  if (manifest && lock) {
    if (manifestSha256(manifestRaw) !== lock.manifest_sha256) {
      add("stale", "E_STALE_MANIFEST", "agentpractices.toml changed since the lock; run `agentpractices lock`");
    }
    if (readFileSync5(lockPath, "utf8") !== serializeLock(lock)) {
      add("integrity", "E_LOCK_FORMAT", "agentpractices.lock.json is not in canonical form; run `agentpractices lock`");
    }
    for (const id of Object.keys(lock.practices).sort()) {
      try {
        await readVendored(root, lock, id);
      } catch (e) {
        if (e instanceof CliError)
          add(e.exitCode === 3 ? "integrity" : "config", "E_VENDORED", e.message);
        else
          throw e;
      }
    }
    const bindingSeen = new Set;
    const addBinding = (message) => {
      if (bindingSeen.has(message))
        return;
      bindingSeen.add(message);
      add("config", "E_BINDING", message);
    };
    for (const [id, cfg] of Object.entries(manifest.practice)) {
      const p = lock.practices[id];
      if (!p)
        continue;
      for (const n of cfg.tighten) {
        const rule = p.rules.find((r) => r.n === n);
        if (!rule)
          addBinding(`${id}: tighten names missing rule ${n}`);
        else if (rule.keyword !== "SHOULD")
          addBinding(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
      }
      for (const b of cfg.enforce) {
        if (!p.rules.some((r) => r.n === b.rule))
          addBinding(`${id}: binding names missing rule ${b.rule}`);
      }
    }
    for (const [id, p] of Object.entries(lock.practices)) {
      for (const n of p.tighten) {
        const rule = p.rules.find((r) => r.n === n);
        if (!rule)
          addBinding(`${id}: tighten names missing rule ${n}`);
        else if (rule.keyword !== "SHOULD")
          addBinding(`${id}: tighten rule ${n} is ${rule.keyword}, not SHOULD`);
      }
      for (const b of p.enforce) {
        if (!p.rules.some((r) => r.n === b.rule))
          addBinding(`${id}: binding names missing rule ${b.rule}`);
      }
    }
    for (const w of manifest.waiver) {
      const p = lock.practices[w.practice];
      if (!p) {
        add("config", "E_WAIVER", `waiver names ${w.practice}, which is not in the lock`);
        continue;
      }
      const rule = p.rules.find((r) => r.n === w.rule);
      if (!rule)
        add("config", "E_WAIVER", `waiver for ${w.practice} names missing rule ${w.rule}`);
      else if (rule.keyword !== "MUST")
        add("config", "E_WAIVER", `waiver for ${w.practice} rule ${w.rule} is ${rule.keyword}, not MUST`);
    }
    const bindingKey = (b) => `${b.rule}:${b.check}`;
    for (const [id, p] of Object.entries(lock.practices)) {
      const cfg = manifest.practice[id];
      if (cfg?.mode === "off") {
        add("stale", "E_LOCK_CONFIG", `${id}: mode = "off" in the manifest but present in the lock; run \`agentpractices lock\``);
        continue;
      }
      const mode = cfg?.mode ?? "enforce";
      const tighten = [...cfg?.tighten ?? []].sort((a, b) => a - b);
      const enforce = cfg?.enforce ?? [];
      const lockTighten = [...p.tighten].sort((a, b) => a - b);
      const lockEnforce = [...p.enforce];
      if (p.mode !== mode || JSON.stringify(lockTighten) !== JSON.stringify(tighten) || JSON.stringify(lockEnforce.map(bindingKey).sort()) !== JSON.stringify(enforce.map(bindingKey).sort())) {
        add("stale", "E_LOCK_CONFIG", `${id}: lock config differs from the manifest; run \`agentpractices lock\``);
      }
    }
    const sortedWaivers = (ws) => [...ws].sort((a, b) => a.practice.localeCompare(b.practice) || a.rule - b.rule);
    if (JSON.stringify(sortedWaivers(lock.waivers)) !== JSON.stringify(sortedWaivers(manifest.waiver))) {
      add("stale", "E_LOCK_WAIVER", "lock waivers differ from the manifest; run `agentpractices lock`");
    }
    for (const [id, p] of Object.entries(lock.practices)) {
      if (p.review_by < today)
        add("info", "W_REVIEW", `${id}: review_by ${p.review_by} has passed; a catalogue problem`);
    }
  }
  if (!opts.frozen && manifest && lock) {
    try {
      const transport = opts.transport === undefined ? createTransport(manifest.catalog, { timeoutMs: opts.timeoutMs ?? 30000, quiet: true }) : opts.transport;
      if (!transport)
        throw new ConfigError("no transport for an online check");
      const catalog = await loadCatalog(manifest.catalog, transport);
      let resolution;
      try {
        resolution = resolveSelection(manifest, catalog);
      } catch (e) {
        if (e instanceof CliError) {
          add("config", "E_SELECT", e.message);
          resolution = null;
        } else
          throw e;
      }
      if (resolution) {
        const selected = new Set(resolution.practices.map((p) => p.entry.id));
        const locked = new Set(Object.keys(lock.practices));
        for (const id of selected) {
          if (!locked.has(id))
            add("stale", "E_SELECT", `${id} now matches the manifest but is not in the lock`);
        }
        for (const id of locked) {
          if (!selected.has(id))
            add("stale", "E_SELECT", `${id} is in the lock but no longer matches the manifest`);
        }
        for (const id of locked) {
          const entry = catalog.byId.get(id);
          if (!entry) {
            add("integrity", "E_CATALOG", `${id} is locked but missing from the catalogue`);
            continue;
          }
          const level = semverLevel(lock.practices[id].version, entry.version);
          if (level === "older") {
            add("integrity", "E_ROLLBACK", `${id}: catalogue version ${entry.version} is older than the locked ${lock.practices[id].version}`);
            continue;
          }
          if (level === "none") {
            if (entry.content_hash !== lock.practices[id].content_hash) {
              add("integrity", "E_HASH", `${id}@${entry.version}: catalogue content hash changed under an unchanged version`);
            }
            continue;
          }
          const policy = manifest.update[level];
          if (policy === "auto") {
            add("stale", "E_UPDATE", `${id}: ${level} update ${lock.practices[id].version} -> ${entry.version} with policy auto`);
          } else {
            add("info", "I_UPDATE", `${id}: ${level} update ${entry.version} available; policy ${policy}`);
          }
          add("info", "W_UNAUTHENTICATED", `${id}@${lock.practices[id].version} is behind the catalogue (${entry.version}); its bytes cannot be authenticated against the current catalogue`);
        }
        try {
          const expected = await planLock({
            root,
            manifest,
            manifestRaw,
            catalog,
            resolution,
            existing: lock,
            transport,
            upgrade: false,
            allowMajor: false,
            today
          });
          if (!locksEqual(expected.lock, lock, { ignoreCatalogMetadata: true })) {
            add("stale", "E_LOCK_DRIFT", "the lock differs from what the manifest and catalogue produce; run `agentpractices lock`");
          }
        } catch (e) {
          if (e instanceof CliError)
            add(e.exitCode === 3 ? "integrity" : "config", "E_LOCK_DRIFT", e.message);
          else
            throw e;
        }
      }
    } catch (e) {
      if (e instanceof CliError)
        add("config", "E_NETWORK", e.message);
      else
        throw e;
    }
  }
  const has = (severity) => problems.some((p) => p.severity === severity);
  const exitCode = has("integrity") ? 3 : has("config") ? 1 : has("stale") ? 2 : 0;
  const order = { integrity: 0, config: 1, stale: 2, info: 3 };
  problems.sort((a, b) => order[a.severity] - order[b.severity] || a.code.localeCompare(b.code) || a.message.localeCompare(b.message));
  return { ok: exitCode === 0, exitCode, problems, frozen: opts.frozen };
}
async function runCheck(parsed) {
  const { globals, flags } = parsed;
  const frozen = (flags.get("frozen") ?? []).includes("true");
  const locked = (flags.get("locked") ?? []).includes("true");
  if (frozen && locked)
    throw new UsageError("--locked and --frozen are mutually exclusive");
  const result = await check({ root: globals.root, frozen, timeoutMs: globals.timeoutMs });
  if (globals.json) {
    writeJson({
      command: "check",
      ok: result.ok,
      exitCode: result.exitCode,
      problems: result.problems,
      frozen: result.frozen
    });
  } else {
    for (const p of result.problems) {
      if (p.severity === "info" && globals.quiet)
        continue;
      writeLine(`${p.severity.toUpperCase()} ${p.code} ${p.message}`);
    }
    if (!globals.quiet) {
      if (result.ok)
        writeLine(`ok: lock is in sync${result.frozen ? " (frozen)" : ""}`);
      else
        writeLine(`check failed: ${result.problems.filter((p) => p.severity !== "info").length} problem(s)`);
    }
  }
  return result.exitCode;
}

// packages/cli/src/lib/commands/init.ts
import { existsSync as existsSync6, readFileSync as readFileSync6, readdirSync as readdirSync2, rmSync as rmSync3 } from "fs";
import { join as join7 } from "path";
var has = (root, ...names) => names.some((name) => existsSync6(join7(root, name)));
function inspectRepo(root) {
  const domains = new Set(["D.AGT.*"]);
  const stage = ["plan", "build", "verify"];
  if (has(root, "package.json", "tsconfig.json", "bun.lock", "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "pyproject.toml", "go.mod", "Cargo.toml", "pom.xml", "build.gradle", "src")) {
    domains.add("D.SWE.*");
  }
  if (has(root, "AGENTS.md", "CLAUDE.md", ".claude", "skills", ".claude-plugin"))
    domains.add("D.AGT.*");
  if (has(root, ".github/workflows", "Dockerfile", "docker-compose.yml", "deploy", "fly.toml", "wrangler.toml")) {
    domains.add("D.OPS.*");
    stage.push("operate");
  }
  if (has(root, "SECURITY.md")) {
    domains.add("D.SEC.*");
  } else {
    try {
      if (readdirSync2(join7(root, ".github/workflows")).some((name) => /security/i.test(name)))
        domains.add("D.SEC.*");
    } catch {}
  }
  if (has(root, "docs", "mkdocs.yml", "astro.config.mjs", "astro.config.ts", "docusaurus.config.js")) {
    domains.add("D.DOC.*");
  }
  if (has(root, "taxonomy"))
    domains.add("D.KNO.*");
  if (has(root, ".claude/agents", "agents"))
    domains.add("D.MAS.*");
  return {
    domains: [...domains].sort(),
    roles: ["orchestrator", "planner", "implementer", "reviewer"],
    stage,
    channel: "include-draft"
  };
}
var GITATTR = [
  "# agentpractices: line endings are part of the hash",
  "agentpractices.toml text eol=lf",
  "agentpractices.lock.json text eol=lf",
  ".agentpractices/** text eol=lf"
];
function ensureGitattributes(root) {
  const path = join7(root, ".gitattributes");
  const existing = existsSync6(path) ? readFileSync6(path, "utf8") : "";
  const lines = existing.split(`
`);
  const missing = GITATTR.filter((line) => !lines.includes(line));
  if (!missing.length)
    return false;
  const lead = existing && !existing.endsWith(`
`) ? `
` : "";
  const gap = existing ? `
` : "";
  writeAtomic(path, existing + lead + gap + missing.join(`
`) + `
`);
  return true;
}
function checkCatalogUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new ConfigError(`--catalog ${JSON.stringify(value)} is not a URL`);
  }
  if (!["http:", "https:", "file:"].includes(url.protocol)) {
    throw new ConfigError("--catalog must be an http(s) or file URL");
  }
  return url.href;
}
async function runInit(parsed) {
  const { globals, flags } = parsed;
  if ((flags.get("pr") ?? []).includes("true")) {
    throw new UsageError("init --pr is phase 2; open the pull request yourself");
  }
  const root = globals.root;
  const manifestPath = join7(root, "agentpractices.toml");
  const lockPath = join7(root, "agentpractices.lock.json");
  if (existsSync6(manifestPath) || existsSync6(lockPath)) {
    throw new ConfigError("this repository is already initialized (agentpractices.toml or agentpractices.lock.json exists)");
  }
  const catalogUrl = checkCatalogUrl(flags.get("catalog")?.[0] ?? "https://agentpractices.dev/catalog.json");
  const proposed = inspectRepo(root);
  const manifest = {
    schema: 1,
    catalog: catalogUrl,
    channel: "include-draft",
    select: { domains: proposed.domains, roles: proposed.roles, stage: proposed.stage, include: [], exclude: [] },
    update: { patch: "auto", minor: "pr", major: "manual" },
    roles: {},
    practice: {},
    waiver: []
  };
  const manifestRaw = writeManifest(manifest);
  const transport = createTransport(manifest.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json
  });
  const catalog = await loadCatalog(manifest.catalog, transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing: null,
    transport,
    upgrade: false,
    allowMajor: false,
    today: new Date().toISOString().slice(0, 10)
  });
  const practices = Object.entries(plan.lock.practices).map(([id, p]) => ({
    id,
    version: p.version,
    vendored: p.vendored
  }));
  const draft = practices.filter((p) => plan.lock.practices[p.id].status === "draft").length;
  const warnings = () => {
    for (const w of plan.warnings)
      process.stderr.write(`agentpractices: warning: ${w}
`);
  };
  if (globals.dryRun) {
    if (globals.json) {
      writeJson({
        command: "init",
        manifest: "agentpractices.toml",
        lock: "agentpractices.lock.json",
        practices,
        gitattributes: false,
        dryRun: true
      });
    } else {
      writeLine(manifestRaw.trimEnd());
      writeLine(`would lock ${practices.length} practices (${draft} draft): ${practices.map((p) => `${p.id}@${p.version}`).join(", ")}`);
    }
    warnings();
    return 0;
  }
  const hadVendored = existsSync6(join7(root, ".agentpractices"));
  writeAtomic(manifestPath, manifestRaw);
  try {
    await applyLock(plan, root);
  } catch (e) {
    rmSync3(manifestPath, { force: true });
    rmSync3(lockPath, { force: true });
    if (!hadVendored) {
      rmSync3(join7(root, ".agentpractices"), { recursive: true, force: true });
    } else {
      for (const id of plan.fetched.keys())
        rmSync3(join7(root, plan.lock.practices[id].vendored), { force: true });
    }
    throw e;
  }
  let wroteGitattributes = false;
  try {
    wroteGitattributes = ensureGitattributes(root);
  } catch (e) {
    plan.warnings.push(`could not write .gitattributes: ${e.message}`);
  }
  if (globals.json) {
    writeJson({
      command: "init",
      manifest: "agentpractices.toml",
      lock: "agentpractices.lock.json",
      practices,
      gitattributes: wroteGitattributes,
      dryRun: false
    });
  } else if (!globals.quiet) {
    writeLine(`initialized: ${practices.length} practices (${draft} draft); wrote agentpractices.toml, agentpractices.lock.json and ${practices.length} vendored files${wroteGitattributes ? "; pinned LF line endings in .gitattributes" : ""}`);
  }
  warnings();
  return 0;
}

// packages/cli/src/lib/commands/lock.ts
import { existsSync as existsSync7, readFileSync as readFileSync7 } from "fs";
import { join as join8 } from "path";
var ID7 = /^BP-\d{4}$/;
function report(parsed, plan, dryRun, locked, warnings) {
  const { globals } = parsed;
  for (const warning of warnings)
    process.stderr.write(`agentpractices: warning: ${warning}
`);
  const practices = Object.entries(plan.lock.practices).map(([id, p]) => ({ id, version: p.version }));
  if (globals.json) {
    writeJson({
      command: "lock",
      changed: locked ? false : plan.changed,
      added: plan.added,
      removed: plan.removed,
      upgraded: plan.upgraded,
      kept: plan.kept,
      practices,
      dryRun
    });
    return;
  }
  if (globals.quiet)
    return;
  if (locked)
    writeLine(`lock is up to date (${practices.length} practices)`);
  else if (!plan.changed)
    writeLine(`lock is unchanged (${practices.length} practices)`);
  else {
    writeLine(`lock ${dryRun ? "would change" : "changed"}: ${plan.added.length} added, ${plan.removed.length} removed, ${plan.upgraded.length} upgraded, ${plan.kept.length} kept (${practices.length} practices)`);
  }
}
async function runLock(parsed) {
  const { globals, flags } = parsed;
  const bool = (name) => (flags.get(name) ?? []).includes("true");
  const one = (name) => flags.get(name)?.[0];
  const upgradeFlag = bool("upgrade");
  const upgradePractice = one("upgrade-practice");
  const allow = one("allow");
  const locked = bool("locked");
  if (locked && (upgradeFlag || upgradePractice !== undefined || allow !== undefined)) {
    throw new UsageError("--locked cannot be combined with --upgrade, --upgrade-practice or --allow");
  }
  if (allow !== undefined && allow !== "major")
    throw new UsageError('--allow only accepts "major"');
  if (allow !== undefined && !upgradeFlag && upgradePractice === undefined) {
    throw new UsageError("--allow major needs --upgrade or --upgrade-practice");
  }
  if (upgradePractice !== undefined && !ID7.test(upgradePractice)) {
    throw new UsageError(`--upgrade-practice needs BP-NNNN, got ${upgradePractice}`);
  }
  const upgrade = upgradeFlag || upgradePractice !== undefined;
  const allowMajor = allow === "major";
  const manifestPath = join8(globals.root, "agentpractices.toml");
  if (!existsSync7(manifestPath))
    throw new ConfigError("no agentpractices.toml; run `agentpractices init` first");
  const manifestRaw = readFileSync7(manifestPath, "utf8");
  const manifest = parseManifest(manifestRaw);
  const today = new Date().toISOString().slice(0, 10);
  validateManifest(manifest, { today });
  const preWarnings = [];
  let existing = null;
  try {
    existing = await readLock(globals.root);
  } catch (e) {
    if (e instanceof ConfigError) {
      preWarnings.push(`existing lock is unreadable; rebuilding it from the manifest: ${e.message}`);
    } else {
      throw e;
    }
  }
  const transport = createTransport(manifest.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json
  });
  const catalog = await loadCatalog(manifest.catalog, transport);
  const resolution = resolveSelection(manifest, catalog);
  const plan = await planLock({
    root: globals.root,
    manifest,
    manifestRaw,
    catalog,
    resolution,
    existing,
    transport,
    upgrade,
    upgradePractice,
    allowMajor,
    today
  });
  if (locked) {
    if (!existing)
      throw new StaleError("no readable agentpractices.lock.json; run `agentpractices lock`");
    if (!locksEqual(plan.lock, existing, { ignoreCatalogMetadata: true })) {
      throw new StaleError("agentpractices.lock.json is out of date; run `agentpractices lock`");
    }
    report(parsed, plan, false, true, [...preWarnings, ...plan.warnings]);
    return 0;
  }
  let warnings = [...preWarnings, ...plan.warnings];
  if (!globals.dryRun) {
    const original = manifestRaw;
    if (plan.manifestChanged)
      writeAtomic(manifestPath, plan.manifestRaw);
    try {
      const result = await applyLock(plan, globals.root);
      warnings = [...preWarnings, ...result.warnings];
    } catch (e) {
      if (plan.manifestChanged)
        writeAtomic(manifestPath, original);
      throw e;
    }
  }
  report(parsed, plan, globals.dryRun, false, warnings);
  return 0;
}

// packages/cli/src/lib/commands/remove.ts
import { existsSync as existsSync8, readFileSync as readFileSync8 } from "fs";
import { join as join9 } from "path";
var ID8 = /^BP-\d{4}$/;
var matchesFilters = (entry, m) => {
  const domainOk = m.select.domains.length === 0 || m.select.domains.some((f) => domainMatches(entry.domain, f));
  const roleOk = m.select.roles.length === 0 || m.select.roles.some((r) => roleMatches(entry.roles, r));
  const stageOk = m.select.stage.length === 0 || stageMatches(entry.stage, m.select.stage);
  return domainOk && roleOk && stageOk;
};
async function runRemove(parsed) {
  const { globals, flags, positionals } = parsed;
  const ids = [...new Set(positionals)];
  if (!ids.length)
    throw new UsageError("remove needs one or more BP-NNNN ids");
  for (const id of ids)
    if (!ID8.test(id))
      throw new UsageError(`${id} is not BP-NNNN`);
  const reason = flags.get("reason")?.[0];
  const manifestPath = join9(globals.root, "agentpractices.toml");
  if (!existsSync8(manifestPath))
    throw new ConfigError("no agentpractices.toml; run `agentpractices init` first");
  const originalRaw = readFileSync8(manifestPath, "utf8");
  const current = parseManifest(originalRaw);
  const transport = createTransport(current.catalog, {
    timeoutMs: globals.timeoutMs,
    quiet: globals.quiet || globals.json
  });
  const catalog = await loadCatalog(current.catalog, transport);
  const existing = await readLock(globals.root);
  const next = JSON.parse(JSON.stringify(current));
  const removed = [];
  const excluded = [];
  const waiversRemoved = [];
  for (const id of ids) {
    const entry = catalog.byId.get(id);
    if (!entry)
      throw new ConfigError(`${id} is not in the catalogue`);
    if (next.select.exclude.includes(id) || next.practice[id]?.mode === "off") {
      throw new ConfigError(`${id} is already excluded`);
    }
    const inInclude = next.select.include.includes(id);
    const stillMatches = matchesFilters(entry, next);
    const inLock = !!existing?.practices[id];
    if (!inInclude && !stillMatches && !inLock)
      throw new ConfigError(`${id} is not selected`);
    if (inInclude) {
      next.select.include = next.select.include.filter((x) => x !== id);
      removed.push(id);
    }
    if (stillMatches || !inInclude && inLock) {
      if (!reason?.trim())
        throw new UsageError(`${id} is still selected by a filter; pass --reason <text>`);
      if (!next.select.exclude.includes(id))
        next.select.exclude.push(id);
      next.practice[id] = { mode: "off", reason, tighten: [], enforce: [] };
      excluded.push(id);
    } else {
      const cfg = next.practice[id];
      if (cfg && cfg.mode === "enforce" && cfg.tighten.length === 0 && cfg.enforce.length === 0 && !cfg.reason) {
        delete next.practice[id];
      }
    }
    const dropped = next.waiver.filter((w) => w.practice === id);
    if (dropped.length) {
      next.waiver = next.waiver.filter((w) => w.practice !== id);
      for (const w of dropped)
        waiversRemoved.push(`${w.practice} r${w.rule}`);
    }
  }
  const manifestRaw = writeManifest(next);
  const { plan, result } = await commitManifestChange({
    root: globals.root,
    manifest: next,
    manifestRaw,
    dryRun: globals.dryRun,
    quiet: globals.quiet,
    json: globals.json,
    timeoutMs: globals.timeoutMs
  });
  if (globals.json) {
    writeJson({
      command: "remove",
      removed,
      excluded,
      waiversRemoved,
      lock: { added: plan.added, removed: plan.removed, upgraded: plan.upgraded, kept: plan.kept },
      dryRun: globals.dryRun
    });
  } else if (!globals.quiet) {
    writeLine(`removed ${removed.join(", ") || "none"}${excluded.length ? `; excluded ${excluded.join(", ")}` : ""}${waiversRemoved.length ? `; removed ${waiversRemoved.length} waiver(s)` : ""} (${Object.keys(plan.lock.practices).length} practices)`);
  }
  for (const w of result ? result.warnings : plan.warnings)
    process.stderr.write(`agentpractices: warning: ${w}
`);
  return 0;
}

// packages/cli/src/lib/commands/sync.ts
import { existsSync as existsSync9, readFileSync as readFileSync9, rmSync as rmSync4 } from "fs";
import { join as join10 } from "path";
async function planSync(opts) {
  const fetched = [];
  const kept = [];
  const verified = [];
  for (const id of Object.keys(opts.lock.practices).sort()) {
    const p = opts.lock.practices[id];
    if (p.vendored !== vendoredPath(id, p.version)) {
      throw new IntegrityError(`${id}: lock says vendored ${p.vendored}, expected ${vendoredPath(id, p.version)}`);
    }
    try {
      await readVendored(opts.root, opts.lock, id);
      kept.push(id);
      verified.push(id);
      continue;
    } catch (e) {
      if (opts.frozen)
        throw e;
    }
    if (!opts.transport)
      throw new IntegrityError(`${id}: no transport for a repair`);
    const missing = !existsSync9(join10(opts.root, p.vendored));
    const raw = await opts.transport.get(p.md_url);
    verifyVendoredSemantics(id, p, raw);
    if (sha256Hex(raw) !== p.file_sha256) {
      if (missing) {
        throw new StaleError(`${id}@${p.version}: the catalogue serves different bytes for the same content; run \`agentpractices lock\` to re-pin`);
      }
      throw new IntegrityError(`${id}@${p.version}: the vendored file is corrupt and the catalogue's bytes do not match the lock's file hash`);
    }
    fetched.push({ id, version: p.version, raw });
    verified.push(id);
  }
  const referenced = new Set(Object.values(opts.lock.practices).map((p) => p.vendored.split("/").pop()));
  const deleted = listVendored(opts.root).filter((name) => !referenced.has(name)).map((name) => `.agentpractices/${name}`);
  return { fetched, deleted, kept, verified, warnings: [] };
}
async function applySync(plan, root) {
  for (const f of plan.fetched)
    await writeVendored(root, f.id, f.version, f.raw);
  for (const p of plan.deleted)
    rmSync4(join10(root, p), { force: true });
  return {
    fetched: plan.fetched.map((f) => f.id),
    deleted: plan.deleted,
    kept: plan.kept,
    verified: plan.verified,
    warnings: plan.warnings
  };
}
async function runSync(parsed) {
  const { globals, flags } = parsed;
  const frozen = (flags.get("frozen") ?? []).includes("true");
  const lock = await readLock(globals.root);
  if (!lock)
    throw new ConfigError("no agentpractices.lock.json; run `agentpractices lock` first");
  const warnings = [];
  const manifestPath = join10(globals.root, "agentpractices.toml");
  let manifest = null;
  if (existsSync9(manifestPath)) {
    const raw = readFileSync9(manifestPath, "utf8");
    manifest = parseManifest(raw);
    if (manifestSha256(raw) !== lock.manifest_sha256) {
      warnings.push("agentpractices.toml changed since the lock; run `agentpractices lock`");
    }
    if (manifest.catalog !== lock.catalog.url) {
      throw new StaleError("lock catalogue URL differs from the manifest; run `agentpractices lock`");
    }
  } else {
    warnings.push("agentpractices.toml is missing; syncing the lock as-is");
  }
  const transport = frozen ? null : createTransport(manifest?.catalog ?? lock.catalog.url, { timeoutMs: globals.timeoutMs, quiet: globals.quiet || globals.json });
  const plan = await planSync({ root: globals.root, lock, transport, frozen });
  plan.warnings.unshift(...warnings);
  const result = globals.dryRun ? {
    fetched: plan.fetched.map((f) => f.id),
    deleted: plan.deleted,
    kept: plan.kept,
    verified: plan.verified,
    warnings: plan.warnings
  } : await applySync(plan, globals.root);
  for (const w of result.warnings)
    process.stderr.write(`agentpractices: warning: ${w}
`);
  if (globals.json) {
    writeJson({
      command: "sync",
      fetched: result.fetched,
      deleted: result.deleted,
      kept: result.kept,
      verified: result.verified,
      dryRun: globals.dryRun
    });
  } else if (!globals.quiet) {
    if (result.fetched.length || result.deleted.length) {
      writeLine(`synced: ${result.fetched.length} fetched, ${result.deleted.length} deleted, ${result.kept.length} already correct`);
    } else {
      writeLine(`synced: ${result.kept.length} already correct`);
    }
  }
  return 0;
}

// packages/cli/src/version.ts
var VERSION2 = "1.0.2";

// packages/cli/src/cli.ts
var DOCS = "https://agentpractices.dev/";
var HELP = `agentpractices ${VERSION2} \u2014 pin the agentpractices.dev practices that govern a repository

Usage:
  agentpractices <command> [flags]

Commands:
  init      Create the manifest, lock and vendored practices
  add       Add practices or selection filters
  remove    Remove a practice
  lock      Resolve the manifest into the lock
  sync      Make .agentpractices/ match the lock
  check     Validate the lock, bindings, waivers and integrity

Flags:
  --json              machine-readable output
  -q, --quiet         suppress non-essential output
  --dry-run           report the plan, write nothing
  --timeout <ms>      network timeout (default 30000)
  --root <dir>        repository root (default: current directory)
  --catalog <url>     catalogue URL for init (default: https://agentpractices.dev/catalog.json)
  -h, --help          show this help
  --version           show the version

Exit codes:
  0 success, 1 config/failure, 2 stale or usage, 3 integrity

Docs: ${DOCS}`;
var SHORT = `Usage: agentpractices <command> [flags]
Commands: ${COMMANDS.join(", ")}
Run agentpractices --help for details.`;
function nearestCommand(input, names = COMMANDS) {
  const distance = (a, b) => {
    const row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1;i <= a.length; i++) {
      let prev = row[0];
      row[0] = i;
      for (let j = 1;j <= b.length; j++) {
        const keep = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
        prev = keep;
      }
    }
    return row[b.length];
  };
  let best = null;
  for (const name of names) {
    const d = distance(input, name);
    if (!best || d < best.d)
      best = { name, d };
  }
  return best?.name ?? null;
}
async function main(argv) {
  let parsed;
  try {
    parsed = parseArgv(argv);
  } catch (err) {
    if (err instanceof CliError) {
      writeError(err, false);
      return err.exitCode;
    }
    throw err;
  }
  const { globals } = parsed;
  if (globals.version) {
    writeLine(VERSION2);
    return 0;
  }
  if (globals.help) {
    writeLine(HELP);
    return 0;
  }
  if (!parsed.command) {
    writeError(new UsageError(SHORT), globals.json);
    return 2;
  }
  if (!COMMANDS.includes(parsed.command)) {
    const guess = nearestCommand(parsed.command);
    writeError(new UsageError(`unknown command ${parsed.command}. Did you mean ${guess}?`), globals.json);
    return 2;
  }
  const handlers = {
    add: runAdd,
    check: runCheck,
    init: runInit,
    lock: runLock,
    remove: runRemove,
    sync: runSync
  };
  const handler = handlers[parsed.command];
  if (!handler) {
    writeError(new UsageError(`the ${parsed.command} command is not implemented in this build`), globals.json);
    return 2;
  }
  try {
    return await handler(parsed);
  } catch (err) {
    if (err instanceof CliError) {
      writeError(err, globals.json);
      return err.exitCode;
    }
    throw err;
  }
}
function cliArgs() {
  const raw = Bun.argv.slice(1);
  if (raw.length && resolve(raw[0]) === Bun.main)
    return raw.slice(1);
  return raw;
}
if (import.meta.main) {
  const args = cliArgs();
  try {
    process.exit(await main(args));
  } catch (err) {
    const json = args.includes("--json");
    if (err instanceof CliError) {
      writeError(err, json);
      process.exit(err.exitCode);
    }
    const message = err.message;
    process.stderr.write(json ? JSON.stringify({ error: { kind: "internal", message, exitCode: 1 } }) + `
` : `agentpractices: internal error: ${message}
`);
    process.exit(1);
  }
}
export {
  main,
  nearestCommand
};
