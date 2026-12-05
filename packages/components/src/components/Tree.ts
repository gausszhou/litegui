/**
* 创建交互式树形结构(适用于文件夹或层级结构)。<br>
* 配置选项包括:<br>
*	+ allow_multiselection: 允许使用 shift 键选择多个元素<br>
*	+ allow_rename: 双击重命名树节点<br>
*	+ allow_drag: 允许拖拽元素<br>
*	+ height: 树的高度<br>
* 节点数据格式如下:<br>
* {<br>
*    id: 唯一标识符,<br>
*    content: HTML 显示内容(如果省略则显示 id)<br>
*	 children: [] 子节点数组,每个子节点具有相同的数据结构<br>
*	 className: 自定义 CSS 类名<br>
*    precontent: 在内容前插入的 HTML<br>
*	 visible: 布尔值,用于控制节点显示/隐藏<br>
*	 dataset: 节点的数据集<br>
*	 onDragData: 节点被拖拽时的回调函数<br>
* }<br>
* 使用 tree.root.addEventListener(...) 监听事件:<br>
* item_selected : 接收 { item: node, data: node.data }<br>
* item_dblclicked: 双击事件<br>
* item_renamed: 重命名事件<br>
* item_moved: 移动事件<br>
*
* @class Tree
* @constructor
*/

import { deprecate } from "@gausszhou/litegui-core";
import { trigger } from "@gausszhou/litegui-core";
import LiteGUI from "../litegui";
import type { LiteBox } from "./Box";

/*********** LiteTree *****************************/
interface TreeOptions {
    id?: string;
    height?: string | number;
    indent_offset?: number;
    collapsed_depth?: number;
    allow_rename?: boolean;
    allow_drag?: boolean;
    allow_multiselection?: boolean;
}

/** 标题行内的 .incontent 元素：重命名时会临时挂上这两个字段 */
interface TreeTitleElement extends HTMLSpanElement {
    _editing?: boolean;
    _old_name?: string;
}

/**
 * 旧版 prototype 风格代码把节点数据、标题行、折叠框、子节点容器直接挂在 <li> 上，
 * 这里用扩展类型描述这些附加字段（不改变 DOM 结构）。
 */
interface TreeItemElement extends HTMLLIElement {
    /** 与节点数据双向链接 */
    data: any;
    /** 标题行 div */
    title_element: HTMLDivElement;
    /** 父节点 id */
    parent_id?: any;
    /** 子节点容器 ul.ltreeitemchildren */
    children_list?: HTMLUListElement;
    /** 折叠框（Box 组件） */
    listbox?: LiteBox;
    /** 折叠状态（不写进 DOM，单独记录） */
    _collapsed?: boolean;
    /** Tree 的节点只会插入到 div/ul 中 */
    parentNode: HTMLElement;
}

export class Tree {

    static INDENT = 20;

    public root: HTMLDivElement;
    /** 顶层节点容器 ul.ltreeitemchildren */
    public root_list: HTMLUListElement | null = null;
    public tree: any;
    public options: TreeOptions;
    public indent_offset: number;
    public collapsed_depth: number;
    public root_item: TreeItemElement;
    public onBackgroundClicked?: (e: MouseEvent, tree: Tree) => void;
    public onContextMenu?: (e: MouseEvent) => void;
    /** 右键点在节点上时触发，info 里是节点元素与其数据 */
    public onItemContextMenu?: (e: MouseEvent, info: { item: TreeItemElement; data: any }) => any;
    /** 节点被选中时触发（沿用旧版参数顺序：data, item） */
    public onItemSelected?: (data: any, item: TreeItemElement) => void;
    /** ctrl 多选追加节点时触发 */
    public onItemAddToSelection?: (data: any, item: TreeItemElement) => void;
    /** 拖拽移动前回调，返回 false 可阻止移动 */
    public onMoveItem?: (item: TreeItemElement | null, parent: TreeItemElement | null) => any;
    /** 拖拽释放到节点上时触发 */
    public onDropItem?: (ev: DragEvent, data: any) => void;
    /** 点击选中时暂时禁止滚动 */
    public _skip_scroll?: boolean;

    /** 旧版签名（已废弃）：Tree(id, data, options) */
    constructor(id: string, data: any, options?: TreeOptions);
    /** 现行签名：Tree(data, options) */
    constructor(data: any, options?: TreeOptions, legacy?: any);
    constructor(data: any, options?: TreeOptions, legacy?: any) {
        // 处理旧版本参数兼容
        if (typeof data === 'string') {
            const id = data;
            data = options;
            options = (legacy || {}) as TreeOptions;
            options.id = id;
            deprecate("tree-legacy-args", "Tree(id, data, options) is deprecated; use Tree(data, options).");
        }

        // 初始化配置项
        this.options = options || {
            allow_rename: false,
            allow_drag: true,
            allow_multiselection: false
        };

        // 创建根节点
        this.root = document.createElement("div");
        if (this.options.id) {
            this.root.id = this.options.id;
        }
        this.root.className = "litetree";

        // 保存树数据
        this.tree = data;

        // 设置缩进偏移量
        this.indent_offset = this.options.indent_offset || 0;

        // 设置高度
        if (this.options.height) {
            this.root.style.height = typeof (this.options.height) === "string"
                ? this.options.height
                : Math.round(this.options.height) + "px";
        }

        // 设置折叠深度
        this.collapsed_depth = this.options.collapsed_depth ?? 3;

        // 绑定背景点击事件（点在节点上时由节点自己处理）
        this.root.addEventListener("click", (e: MouseEvent) => {
            var target = e.target as HTMLElement | null;
            if (target && target !== this.root && target.closest && target.closest(".ltreeitem")) return;
            this.onBackgroundClicked?.(e, this);
        });

        // 绑定右键菜单事件
        this.root.addEventListener("contextmenu", (e: MouseEvent) => {
            if (e.button !== 2) return false;
            this.onContextMenu?.(e);
            e.preventDefault();
            return false;
        });

        // 创建根节点项
        const rootItem = this.createAndInsert(data, this.options, null);
        if (!rootItem) {
            throw new Error("Error in LiteGUI.Tree, createAndInsert returned null");
        }
        rootItem.className += " root_item";
        this.root_item = rootItem;
    }

    /**
    * update tree with new data (old data will be thrown away)
    * @method updateTree
    * @param {object} data
    */
    updateTree(data: any): void {
        this.root.innerHTML = "";
        this.root_list = null;
        var root_item = this.createAndInsert(data, this.options, null);
        if (root_item) {
            root_item.className += " root_item";
            this.root_item = root_item;
        }
        else
            this.root_item = null as unknown as TreeItemElement; // 历史行为：根节点创建失败时置空
    }

/**
* update tree with new data (old data will be thrown away)
* @method insertItem
* @param {object} data
* @param {string} parent_id
* @param {number} position index in case you want to add it before the last position
* @param {object} options
* @return {DIVElement}
*/
insertItem(data: any, parent_id?: any, position?: any, options?: any): TreeItemElement | undefined {
    if (!parent_id) {
        var root = (this.root_list ? this.root_list.children[0] : undefined) as TreeItemElement | undefined;
        if (root)
            parent_id = root.dataset["item_id"];
    }

    var element = this.createAndInsert(data, options, parent_id, position);

    //update parent collapse button
    if (parent_id)
        this._updateListBox(this._findElement(parent_id)); //no options here, this is the parent

    return element;
}

createAndInsert(data: any, options?: any, parent_id?: any, element_index?: any): TreeItemElement | undefined {
    // find parent
    var parent: TreeItemElement | null = null;
    if (parent_id)
        parent = this.getItem(parent_id);

    // find level
    var child_level = parent ? parseInt(parent.dataset["level"] ?? "0", 10) + 1 : 0;

    // create
    var element = this.createTreeItem(data, options, child_level);
    if (!element) //error creating element
        return;

    element.parent_id = parent_id === undefined ? null : parent_id;

    // check
    if (data && data.id) {
        var existing_item = this.getItem(data.id);
        if (existing_item && existing_item !== element)
            console.warn("There another item with the same ID in this tree");
    }

    // insert
    this._insertInside(element, parent, element_index, child_level);

    // children
    if (data.children) {
        for (var i = 0; i < data.children.length; ++i) {
            this.createAndInsert(data.children[i], options, element.dataset["item_id"]);
        }
    }

    // update collapse button
    this._updateListBox(element, options, child_level);

    if (options && options.selected)
        this.markAsSelected(element, true);

    return element;
}

/** 取（必要时重建）顶层节点容器 ul.ltreeitemchildren */
_getRootList(): HTMLUListElement {
    if (!this.root_list || this.root_list.parentNode !== this.root) {
        var list = document.createElement("ul");
        list.className = "ltreeitemchildren";
        this.root.appendChild(list);
        this.root_list = list;
    }
    return this.root_list;
}

/** 设置节点层级：dataset.level / ltree-level-* 类 / 缩进 */
_setItemLevel(element: TreeItemElement, level: number): void {
    var previous_level = element.dataset["level"];
    if (previous_level !== undefined)
        element.classList.remove("ltree-level-" + previous_level);

    element.dataset["level"] = String(level);
    element.classList.add("ltree-level-" + level);

    var indent = element.title_element.querySelector<HTMLSpanElement>(".indentblock");
    if (indent)
        indent.style.paddingLeft = ((level + this.indent_offset) * Tree.INDENT) + "px"; //inner padding
}

/** 整棵子树层级平移（移动 / 提升节点后用） */
_shiftSubtreeLevel(element: TreeItemElement, delta: number): void {
    if (!delta)
        return;
    var items: TreeItemElement[] = [element].concat(this._findChildElements(element) || []);
    for (var i = 0; i < items.length; ++i)
        this._setItemLevel(items[i], parseInt(items[i].dataset["level"] ?? "0", 10) + delta);
}

//element to add, parent node (null means top level), position inside children, the depth level
_insertInside(element: any, parent: any, offset_index?: any, level?: any): void {
    var parent_element = (parent || null) as TreeItemElement | null;
    var container = parent_element && parent_element.children_list
        ? parent_element.children_list
        : this._getRootList();

    var child_level = level !== undefined
        ? level
        : (parent_element ? parseInt(parent_element.dataset["level"] ?? "0", 10) + 1 : 0);
    this._setItemLevel(element as TreeItemElement, child_level);

    if (offset_index === undefined || offset_index === null) {
        container.appendChild(element);
        return;
    }

    var before = container.children[offset_index] as TreeItemElement | undefined;
    container.insertBefore(element, before || null);
}

_isNodeChildrenVisible(id: any): boolean {
    var node = this.getItem(id);
    if (!node)
        return false;
    if (node.classList.contains("hidden"))
        return false;

    //check collapsed state
    if (node._collapsed)
        return false;
    return true;
}

_findElement(id: any): TreeItemElement | null {
    if (!id || id.constructor !== String)
        throw ("findElement param must be string with item id");
    var safe_id = String(id).replace(/\s/g, "_");
    var items = this.root.querySelectorAll<TreeItemElement>(".ltreeitem");
    for (var i = 0; i < items.length; ++i) {
        if (items[i].classList.contains("ltreeitem-" + safe_id))
            return items[i];
    }

    return null;
}

_findElementIndex(id: any): number {
    var node = this.getItem(id);
    if (!node || !node.parentNode)
        return -1;
    return Array.prototype.indexOf.call(node.parentNode.children, node);
}

_findElementLastChildIndex(start_index: any): number {
    if (start_index == -1 || !this.root_list)
        return -1;

    var node = this.root_list.children[start_index] as TreeItemElement | undefined;
    if (!node || !node.children_list)
        return -1;
    return node.children_list.children.length - 1;
}

//returns child elements (you can control levels)
_findChildElements(id: any, only_direct?: any): TreeItemElement[] | undefined {
    var node = this.getItem(id);
    if (!node || !node.children_list)
        return;

    var direct_children = Array.prototype.slice.call(node.children_list.children) as TreeItemElement[];
    if (only_direct)
        return direct_children;

    var result: TreeItemElement[] = [];
    for (var i = 0; i < direct_children.length; ++i) {
        result.push(direct_children[i]);
        var descendants = this._findChildElements(direct_children[i]);
        if (descendants)
            result = result.concat(descendants);
    }

    return result;
}

createTreeItem(data: any, options?: any, level?: any): TreeItemElement | undefined {
    if (data === null || data === undefined) {
        console.error("Tree item cannot be null");
        return;
    }

    options = options || this.options;

    var root = document.createElement("li") as TreeItemElement;
    root.className = "ltreeitem";
    var that = this;

    //ids are not used because they could collide, classes instead
    if (data.id) {
        var safe_id = String(data.id).replace(/\s/g, "_");
        root.className += " ltreeitem-" + safe_id;
        root.dataset["item_id"] = data.id;
    }

    if (data.dataset)
        for (var key in data.dataset)
            root.dataset[key] = data.dataset[key];

    data.DOM = root; //double link
    root.data = data;

    if (level !== undefined) {
        root.dataset["level"] = String(level);
        root.classList.add("ltree-level-" + level);
    }

    var title_element = document.createElement("div");
    title_element.className = "ltreeitemtitle";
    if (data.className)
        title_element.className += " " + data.className;

    title_element.innerHTML = "<span class='precontent'></span><span class='indentblock'></span><span class='collapsebox'></span><span class='incontent'></span><span class='postcontent'></span>";

    var content = data.content || data.id || "";
    title_element.querySelector(".incontent")!.innerHTML = content;

    if (data.precontent)
        title_element.querySelector(".precontent")!.innerHTML = data.precontent;

    if (data.postcontent)
        title_element.querySelector(".postcontent")!.innerHTML = data.postcontent;

    root.appendChild(title_element);
    root.title_element = title_element;

    // 缩进（层级越深缩进越多）
    if (level !== undefined) {
        var indent = title_element.querySelector<HTMLSpanElement>(".indentblock");
        if (indent)
            indent.style.paddingLeft = ((level + this.indent_offset) * Tree.INDENT) + "px"; //inner padding
    }

    // 子节点容器：折叠时直接切它的 .hidden
    var children_list = document.createElement("ul");
    children_list.className = "ltreeitemchildren";
    root.appendChild(children_list);
    root.children_list = children_list;

    if (data.visible === false)
        root.style.display = "none";

    //var row = root.querySelector(".ltreeitemtitle .incontent");
    var row = root;
    row.addEventListener("click", onNodeSelected);
    row.addEventListener("dblclick", onNodeDblClicked);
    // 折叠框：点箭头展开/折叠，不触发选中
    var collapsebox = title_element.querySelector(".collapsebox");
    if (collapsebox) {
        collapsebox.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            that.onClickBox(e as MouseEvent, root);
        });
    }

    row.addEventListener("contextmenu", function (e) {
        var item = this as TreeItemElement;
        e.preventDefault();
        e.stopPropagation();

        if (e.button != 2) //right button
            return;

        if (that.onItemContextMenu)
            return that.onItemContextMenu(e, { item: item, data: item.data });

        return false;
    });

    function onNodeSelected(this: HTMLElement, e: MouseEvent) {
        e.preventDefault();
        e.stopPropagation();

        //var title = this.parentNode;
        //var item = title.parentNode;
        var node = this as TreeItemElement;
        // 旧代码读的是标题行上的 _editing（真正打标记的是 .incontent），这里保持动态属性访问
        var title: any = node.title_element;

        if (title._editing)
            return;

        if (e.ctrlKey && that.options.allow_multiselection) {
            //check if selected
            if (that.isNodeSelected(node)) {
                node.classList.remove("selected");
                trigger(that, "item_remove_from_selection", { item: node, data: node.data });
                trigger(that.root, "item_remove_from_selection", { item: node, data: node.data }); //LEGACY
                return;
            }

            //mark as selected
            that.markAsSelected(node, true);
            trigger(that, "item_add_to_selection", { item: node, data: node.data });
            trigger(that.root, "item_add_to_selection", { item: node, data: node.data }); //LEGACY
            var r = false;
            if (data.callback)
                r = data.callback.call(that, node);

            if (!r && that.onItemAddToSelection)
                that.onItemAddToSelection(node.data, node);
        }
        if (e.shiftKey && that.options.allow_multiselection) {
            //select from current selection till here
            //current
            var last_item = that.getSelectedItem();
            if (!last_item)
                return;

            if (last_item === node)
                return;

            var nodeList = Array.prototype.slice.call(last_item.parentNode.children);
            var last_index = nodeList.indexOf(last_item);
            var current_index = nodeList.indexOf(node);

            var items = current_index > last_index ? nodeList.slice(last_index, current_index) : nodeList.slice(current_index, last_index);
            for (var i = 0; i < items.length; ++i) {
                var item = items[i];
                //console.log(item);
                //mark as selected
                that.markAsSelected(item, true);
                trigger(that, "item_add_to_selection", { item: item, data: item.data });
                trigger(that.root, "item_add_to_selection", { item: item, data: item.data }); //LEGACY
            }
        }
        else {
            //mark as selected
            that.markAsSelected(node);

            that._skip_scroll = true; //avoid scrolling while user clicks something
            trigger(that, "item_selected", { item: node, data: node.data });
            trigger(that.root, "item_selected", { item: node, data: node.data }); //LEGACY
            var r = false;
            if (data.callback)
                r = data.callback.call(that, node);

            if (!r && that.onItemSelected)
                that.onItemSelected(node.data, node);
            that._skip_scroll = false;
        }
    }

    function onNodeDblClicked(this: HTMLElement, e: MouseEvent) {
        var node = this as TreeItemElement; //this.parentNode;
        var title = node.title_element.querySelector<TreeTitleElement>(".incontent")!;

        trigger(that, "item_dblclicked", node);
        trigger(that.root, "item_dblclicked", node); //LEGACY

        if (!title._editing && that.options.allow_rename) {
            title._editing = true;
            title._old_name = title.innerHTML;
            var that2 = title;
            title.innerHTML = "<input type='text' value='" + title.innerHTML + "' />";
            var input = title.querySelector("input")!;

            //loose focus when renaming
            input.addEventListener("blur", function (e) {
                var new_name = (e.target as HTMLInputElement).value;
                setTimeout(function () { that2.innerHTML = new_name; }, 1); //bug fix, if I destroy input inside the event, it produce a NotFoundError
                //item.node_name = new_name;
                delete that2._editing;
                trigger(that.root, "item_renamed", { old_name: that2._old_name, new_name: new_name, item: node, data: node.data });
                delete that2._old_name;
            });

            //finishes renaming
            input.addEventListener("keydown", function (e) {
                if (e.keyCode != 13)
                    return;
                this.blur();
            });

            //set on focus
            input.focus();

            e.preventDefault();
        }

        e.preventDefault();
        e.stopPropagation();
    }

    //dragging element on tree
    var draggable_element = title_element;
    if (this.options.allow_drag) {
        draggable_element.draggable = true;

        //starts dragging this element
        draggable_element.addEventListener("dragstart", function (ev) {
            //this.removeEventListener("dragover", on_drag_over ); //avoid being drag on top of himself
            //ev.dataTransfer.setData("node-id", this.parentNode.id);
            ev.dataTransfer!.setData("item_id", (this.parentNode as TreeItemElement).dataset["item_id"]!);
            if (!data.onDragData)
                return;

            var drag_data = data.onDragData();
            if (drag_data) {
                for (var i in drag_data)
                    ev.dataTransfer!.setData(i, drag_data[i]);
            }
        });
    }

    var count = 0;

    //something being dragged entered
    draggable_element.addEventListener("dragenter", function (ev): boolean | void {
        ev.preventDefault();
        if (data.skipdrag)
            return false;

        if (count == 0)
            title_element.classList.add("dragover");
        count++;
    });

    draggable_element.addEventListener("dragleave", function (ev) {
        ev.preventDefault();
        //console.log(data.id);
        count--;
        if (count == 0)
            title_element.classList.remove("dragover");
        //if(ev.srcElement == this) return;
    });

    //test if allows to drag stuff on top?
    draggable_element.addEventListener("dragover", on_drag_over);
    function on_drag_over(ev: DragEvent): void {
        ev.preventDefault();
    }

    draggable_element.addEventListener("drop", function (ev): boolean | void {
        title_element.classList.remove("dragover");
        ev.preventDefault();
        if (data.skipdrag)
            return false;

        var item_id = ev.dataTransfer!.getData("item_id");

        //var data = ev.dataTransfer.getData("Text");
        if (!item_id) {
            trigger(that.root, "drop_on_item", { item: this, event: ev });
            if (that.onDropItem)
                that.onDropItem(ev, (this.parentNode as TreeItemElement).data);
            return;
        }

        //try
        {
            var parent_id = (this.parentNode as TreeItemElement).dataset["item_id"];

            if (!that.onMoveItem || (that.onMoveItem && that.onMoveItem(that.getItem(item_id), that.getItem(parent_id)) != false)) {
                if (that.moveItem(item_id, parent_id))
                    trigger(that.root, "item_moved", { item: that.getItem(item_id), parent_item: that.getItem(parent_id) });
            }
        }
        /*
        catch (err)
        {
            console.error("Error: " + err );
        }
        */

        if (that.onDropItem)
            that.onDropItem(ev, (this.parentNode as TreeItemElement).data);
    });

    return root;
}

/**
* remove from the tree the items that do not have a name that matches the string
* @method filterByName
* @param {string} name
*/
filterByName(name: string): void {
    var keyword = name ? name.toLowerCase() : "";

    this._applyFilter(function (item: TreeItemElement) {
        if (!keyword)
            return true;

        var content = item.querySelector(".incontent");
        if (!content)
            return false;

        return content.innerHTML.toLowerCase().indexOf(keyword) != -1;
    });
}

/**
* remove from the tree the items that do not pass the custom rule
* 回调收到 (节点元素, .incontent 元素, param)，节点数据可以用 node.data 取
* @method filterByRule
* @param {function} callback_to_filter
* @param {object} param
*/
filterByRule(callback_to_filter: any, param?: any): void {
    if (!callback_to_filter)
        throw ("filterByRule requires a callback");

    this._applyFilter(function (item: TreeItemElement) {
        var content = item.querySelector(".incontent");
        return !!callback_to_filter(item, content, param);
    });
}

/** 递归过滤整棵树：命中节点的祖先也一起显示，空规则时恢复全部 */
_applyFilter(match: (item: TreeItemElement) => boolean): void {
    var items = Array.prototype.slice.call(this.root.querySelectorAll<TreeItemElement>(".ltreeitem")) as TreeItemElement[];
    var visible: TreeItemElement[] = [];

    // 命中的节点 + 其所有祖先都可见
    for (var i = 0; i < items.length; ++i) {
        if (!match(items[i]))
            continue;

        var node: TreeItemElement | null = items[i];
        while (node && visible.indexOf(node) == -1) {
            visible.push(node);
            node = this.getParent(node);
        }
    }

    for (var j = 0; j < items.length; ++j) {
        var item = items[j];
        var item_visible = visible.indexOf(item) != -1 && !(item.data && item.data.visible === false);
        if (item_visible)
            item.classList.remove("filtered");
        else
            item.classList.add("filtered");

        // 恢复缩进：按层级重新算 .indentblock 的 paddingLeft
        var indent = item.title_element.querySelector<HTMLSpanElement>(".indentblock");
        if (indent)
            indent.style.paddingLeft = ((parseInt(item.dataset["level"] ?? "0", 10) + this.indent_offset) * Tree.INDENT) + "px";
    }
}

/**
* get the item with that id, returns the HTML element
* @method getItem
* @param {string} id
* @return {Object}
*/
getItem(id: any): TreeItemElement | null {
    if (!id)
        return null;

    if (id.classList) //if it is already a node
        return id;

    var items = this.root.querySelectorAll<TreeItemElement>(".ltreeitem");
    for (var i = 0; i < items.length; ++i) {
        if (items[i].dataset["item_id"] === id)
            return items[i];
    }

    return null;
}

/**
* in case an item is collapsed, it expands it to show children
* @method expandItem
* @param {string} id
*/
expandItem(id: any, parents?: any): void {
    var item = this.getItem(id);
    if (!item)
        return;

    this._setCollapsed(item, false);

    if (!parents)
        return;

    var parent = this.getParent(item);
    if (parent)
        this.expandItem(parent, parents);
}

/**
* in case an item is expanded, it collapses it to hide children
* @method collapseItem
* @param {string} id
*/
collapseItem(id: any): void {
    var item = this.getItem(id);
    if (!item)
        return;

    this._setCollapsed(item, true);
}

/** 展开 / 折叠：直接切子节点容器 ul.ltreeitemchildren 的 .hidden */
_setCollapsed(node: TreeItemElement, collapsed: boolean): void {
    node._collapsed = collapsed;
    node.classList.toggle("is-collapsed", collapsed);

    var list = node.children_list;
    if (list)
        list.classList.toggle("hidden", collapsed);

    // 折叠框里的箭头：有子节点才有意义
    var glyph = node.listbox ? node.listbox.root : null;
    if (glyph && node.classList.contains("has-children"))
        glyph.textContent = collapsed ? "▸" : "▾";
}

/**
* Tells you if the item its out of the view due to the scrolling
* @method isInsideArea
* @param {string} id
*/
isInsideArea(id: any): boolean {
    var item = id.constructor === String ? this.getItem(id) : id;
    if (!item)
        return false;

    var rects = this.root.getClientRects();
    if (!rects.length)
        return false;
    var r = rects[0];
    var h = r.height;
    var y = item.offsetTop;

    if (this.root.scrollTop < y && y < (this.root.scrollTop + h))
        return true;
    return false;
}

/**
* Scrolls to center this item
* @method scrollToItem
* @param {string} id
*/
scrollToItem(id: any): void {
    var item = id.constructor === String ? this.getItem(id) : id;
    if (!item)
        return;

    var container = this.root.parentNode as HTMLElement;

    if (!container)
        return;

    var rect = container.getBoundingClientRect();
    if (!rect)
        return;
    var h = rect.height;
    var x = (parseInt(item.dataset["level"] ?? "0", 10) + this.indent_offset) * Tree.INDENT + 50;

    container.scrollTop = item.offsetTop - (h * 0.5) | 0;
    if (rect.width * 0.75 < x)
        container.scrollLeft = x;
    else
        container.scrollLeft = 0;
}

/**
* mark item as selected
* @method setSelectedItem
* @param {string} id
*/
setSelectedItem(id: any, scroll?: any, send_event?: any): TreeItemElement | null | undefined {
    if (!id) {
        //clear selection
        this.unmarkAllAsSelected();
        return;
    }

    var node = this.getItem(id);
    if (!node) //not found
        return null;

    //already selected
    if (node.classList.contains("selected"))
        return;

    this.markAsSelected(node);
    if (scroll && !this._skip_scroll)
        this.scrollToItem(node);

    //expand parents
    this.expandItem(node, true);

    if (send_event)
        trigger(node, "click");

    return node;
}

/**
* adds item to selection (multiple selection)
* @method addItemToSelection
* @param {string} id
*/
addItemToSelection(id: any): TreeItemElement | null | undefined {
    if (!id)
        return;

    var node = this.getItem(id);
    if (!node) //not found
        return null;

    this.markAsSelected(node, true);
    return node;
}

/**
* remove item from selection (multiple selection)
* @method removeItemFromSelection
* @param {string} id
*/
removeItemFromSelection(id: any): TreeItemElement | null | void {
    if (!id)
        return;
    var node = this.getItem(id);
    if (!node) //not found
        return null;
    node.classList.remove("selected");
}

/**
* returns the first selected item (its HTML element)
* @method getSelectedItem
* @return {HTML}
*/
getSelectedItem(): TreeItemElement | null {
    return this.root.querySelector<TreeItemElement>(".ltreeitem.selected");
}

/**
* returns an array with the selected items (its HTML elements)
* @method getSelectedItems
* @return {HTML}
*/
getSelectedItems(): NodeListOf<TreeItemElement> {
    return this.root.querySelectorAll<TreeItemElement>(".ltreeitem.selected");
}

/**
* returns if an item is selected
* @method isItemSelected
* @param {string} id
* @return {bool}
*/
isItemSelected(id: any): boolean {
    var node = this.getItem(id);
    if (!node)
        return false;
    return this.isNodeSelected(node);
}

/**
* returns the children of an item
* @method getChildren
* @param {string} id could be string or node directly
* @param {bool} [only_direct=false] to get only direct children
* @return {Array}
*/
getChildren(id: any, only_direct?: any): TreeItemElement[] {
    if (id && id.constructor !== String && id.dataset)
        id = id.dataset["item_id"];
    // 父节点找不到时 _findChildElements 返回 undefined，保持原有运行期行为
    return this._findChildElements(id, only_direct) as TreeItemElement[];
}

/**
* returns the parent of a item
* @method getParent
* @param {string} id
* @return {HTML}
*/
getParent(id_or_node: any): TreeItemElement | null {
    var element = this.getItem(id_or_node);
    if (element)
        return this.getItem(element.parent_id);
    return null;
}

/**
* returns an array with all the ancestors (从父到根，不包含节点自己)
* @method getAncestors
* @param {string} id
* @return {Array}
*/
getAncestors(id_or_node: any, result?: any[]): any[] {
    result = result || [];
    var element = this.getItem(id_or_node);
    if (!element)
        return result;

    var parent = this.getParent(element);
    if (parent) {
        result.push(parent);
        return this.getAncestors(parent, result);
    }

    return result;
}

/**
* returns true if the first node is an ancestor of the second one
* @method isAncestor
* @param {string} child potential ancestor
* @param {string} node
* @return {bool}
*/
isAncestor(child: any, node: any): boolean {
    var ancestor = this.getItem(child);
    var element = this.getItem(node);
    if (!ancestor || !element || ancestor === element)
        return false;

    var parent = this.getParent(element);
    while (parent) {
        if (parent === ancestor)
            return true;
        parent = this.getParent(parent);
    }

    return false;
}

/**
* move item with id to be child of parent_id
* @method moveItem
* @param {string} id
* @param {string} parent_id
* @return {bool}
*/
moveItem(id: any, parent_id: any): boolean {
    if (id === parent_id)
        return false;

    var node = this.getItem(id);
    var parent = this.getItem(parent_id);

    // 不能把节点移动到自己的后代下
    if (!node || !parent || this.isAncestor(node, parent))
        return false;

    var old_parent = this.getParent(node);
    if (parent === old_parent)
        return false;

    var old_level = parseInt(node.dataset["level"] ?? "0", 10);
    var level_offset = (parseInt(parent.dataset["level"] ?? "0", 10) + 1) - old_level;

    //replace parent info
    node.parent_id = parent_id;

    //reinsert into the new parent's children list
    this._insertInside(node, parent, undefined, old_level + level_offset);

    //整棵子树层级平移（节点自身已由 _insertInside 设好层级）
    var descendants = this._findChildElements(node) || [];
    for (var i = 0; i < descendants.length; ++i)
        this._setItemLevel(descendants[i], parseInt(descendants[i].dataset["level"] ?? "0", 10) + level_offset);

    //update collapse button
    this._updateListBox(parent);
    if (old_parent)
        this._updateListBox(old_parent);

    return true;
}

/**
* remove item with given id
* @method removeItem
* @param {string} id
* @param {bool} remove_children
* @return {bool}
*/
removeItem(id_or_node: any, remove_children?: any): boolean {
    var node = id_or_node;
    if (typeof (id_or_node) == "string")
        node = this.getItem(id_or_node);
    if (!node)
        return false;

    //get parent
    var parent = this.getParent(node);

    // 历史语义：remove_children 为假时直接子节点提升一层，而不是一起删掉
    if (!remove_children && node.children_list) {
        var promoted = Array.prototype.slice.call(node.children_list.children) as TreeItemElement[];
        var grandparent_list = parent && parent.children_list ? parent.children_list : this._getRootList();
        for (var j = 0; j < promoted.length; ++j) {
            var child = promoted[j];
            grandparent_list.appendChild(child);
            child.parent_id = parent ? parent.dataset["item_id"] : null;
            this._shiftSubtreeLevel(child, -1);
        }
    }

    //remove html element (子节点随元素一起从 DOM 中移除)
    if (node.parentNode)
        node.parentNode.removeChild(node);

    //update parent collapse button
    if (parent)
        this._updateListBox(parent);
    return true;
}

/**
* update a given item with new data
* @method updateItem
* @param {string} id
* @param {object} data
*/
updateItem(id: any, data: any): boolean {
    var node = this.getItem(id);
    if (!node)
        return false;

    node.data = data;
    if (data.id)
        node.id = data.id; //this updateItemId ?
    if (data.content) {
        //node.title_element.innerHTML = "<span class='precontent'></span><span class='incontent'>" +  + "</span><span class='postcontent'></span>";
        var incontent = node.title_element.querySelector(".incontent")!;
        incontent.innerHTML = data.content;
    }

    return true;
}

/**
* update a given item id and the link with its children
* @method updateItemId
* @param {string} old_id
* @param {string} new_id
*/
updateItemId(old_id: any, new_id: any): boolean {
    var node = this.getItem(old_id);
    if (!node)
        return false;

    var old_safe_id = String(old_id).replace(/\s/g, "_");
    var new_safe_id = String(new_id).replace(/\s/g, "_");

    // 类名、dataset、元素 id、节点数据里的 id 全部同步，否则 getItem(old_id) 还能查到
    node.classList.remove("ltreeitem-" + old_safe_id);
    node.classList.add("ltreeitem-" + new_safe_id);
    node.dataset["item_id"] = new_id;
    node.id = new_id;
    if (node.data)
        node.data.id = new_id;

    // 直接子节点的 parent_id 跟着改
    var children = node.children_list ? Array.prototype.slice.call(node.children_list.children) as TreeItemElement[] : [];
    for (var i = 0; i < children.length; ++i)
        children[i].parent_id = new_id;

    return true;
}


/**
* clears all the items
* @method clear
* @param {bool} keep_root if you want to keep the root item
*/
clear(keep_root?: any): void {
    if (!keep_root) {
        this.root.innerHTML = "";
        this.root_list = null;
        return;
    }

    var items = this.root.querySelectorAll<TreeItemElement>(".ltreeitem");
    for (var i = 1; i < items.length; i++) {
        var item = items[i];
        if (item.parentNode)
            item.parentNode.removeChild(item);
    }
}


getNodeByIndex(index: any): TreeItemElement {
    var items = this.root.querySelectorAll<TreeItemElement>(".ltreeitem");
    return items[index];
}

//private ********************************

unmarkAllAsSelected(): void {
    this.root.classList.remove("selected");
    var selected_array = this.root.querySelectorAll(".ltreeitem.selected");
    if (selected_array) {
        for (var i = 0; i < selected_array.length; i++)
            selected_array[i].classList.remove("selected");
    }
    var semiselected = this.root.querySelectorAll(".ltreeitem.semiselected");
    for (var i = 0; i < semiselected.length; i++)
        semiselected[i].classList.remove("semiselected");
}

isNodeSelected(node: any): boolean {
    //already selected
    if (node.classList.contains("selected"))
        return true;
    return false;
}

markAsSelected(node: any, add_to_existing_selection?: any): void {
    //already selected
    if (node.classList.contains("selected"))
        return;

    //clear old selection
    if (!add_to_existing_selection)
        this.unmarkAllAsSelected();

    //mark as selected (it was node.title_element?)
    node.classList.add("selected");

    //go up and semiselect
    var parent = this.getParent(node);
    var visited = [];
    while (parent && visited.indexOf(parent) == -1) {
        parent.classList.add("semiselected");
        visited.push(parent);
        parent = this.getParent(parent);
    }
    /*
    var parent = node.parentNode.parentNode; //two elements per level
    while(parent && parent.classList.contains("ltreeitem"))
    {
        parent.title_element.classList.add("semiselected");
        parent.parentNode.parentNode;
    }
    */
}

//updates the widget to collapse
_updateListBox(node: TreeItemElement | null, options?: any, current_level?: any): void {
    if (!node)
        return;

    if (!node.listbox) {
        var pre = node.title_element.querySelector(".collapsebox")!;
        var box = new LiteGUI.Box();
        box.stopPropagation = true;
        box.root.className = "listbox";
        // LiteBox 自己会 stopPropagation，所以点击必须直接绑在它的 root 上
        box.root.addEventListener("click", (e: MouseEvent) => {
            e.preventDefault();
            e.stopPropagation();
            this.onClickBox(e, node);
        });
        pre.appendChild(box.root);
        node.listbox = box;
    }

    var child_elements = node.children_list ? node.children_list.children : null;
    var has_children = !!(child_elements && child_elements.length);
    node.classList.toggle("has-children", has_children);
    node.listbox.root.classList.toggle("empty", !has_children);
    node.listbox.setEmpty(!has_children);
    if (has_children)
        node.listbox.root.textContent = node._collapsed ? "▸" : "▾";

    // 初始化折叠状态：显式 collapsed 或超过 collapsed_depth
    if ((options && options.collapsed) || (current_level !== undefined && current_level >= this.collapsed_depth))
        this._setCollapsed(node, true);
}

onClickBox(_e: MouseEvent, node: any): void {
    var item = this.getItem(node);
    if (!item)
        return;

    this._setCollapsed(item, !item._collapsed);
}
}
