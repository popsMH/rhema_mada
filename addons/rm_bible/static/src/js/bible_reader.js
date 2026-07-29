/** @odoo-module **/

import publicWidget from "@web/legacy/js/public/public_widget";
import { rpc } from "@web/core/network/rpc";
import { _t } from "@web/core/l10n/translation";
import { debounce } from "@web/core/utils/timing";

const DEFAULT_BOOK_CODE = "JHN";
const DEFAULT_CHAPTER = 3;
const SEARCH_DEBOUNCE = 350;
const MIN_SEARCH_LENGTH = 3;

const BibleReader = publicWidget.Widget.extend({
    selector: ".s_rhema_bible",
    // The reader must stay inert in the builder: what it injects would end up in
    // the saved page arch, freezing today's book list and verses into the page.
    disabledInEditableMode: true,
    events: {
        "click .o_rhema_bible_book_menu .o_rhema_bible_option": "_onBookSelected",
        "click .o_rhema_bible_chapter_menu .o_rhema_bible_option": "_onChapterSelected",
        "click .o_rhema_bible_result": "_onResultSelected",
        "input .o_rhema_bible_search_input": "_onSearchInput",
    },

    /**
     * @override
     */
    async start() {
        this.books = [];
        this.currentBook = null;
        this.currentChapter = null;
        this.bookMenuEl = this.el.querySelector(".o_rhema_bible_book_menu");
        this.chapterMenuEl = this.el.querySelector(".o_rhema_bible_chapter_menu");
        this.versesEl = this.el.querySelector(".o_rhema_bible_verses");
        this.titleEl = this.el.querySelector(".o_rhema_bible_reader_title");
        this._debouncedSearch = debounce(this._search.bind(this), SEARCH_DEBOUNCE);

        await this._super(...arguments);
        await this._loadBooks();
    },

    //--------------------------------------------------------------------------
    // Data
    //--------------------------------------------------------------------------

    async _loadBooks() {
        let data;
        try {
            data = await rpc("/baiboly/books");
        } catch {
            this._renderMessage(_t("The Bible could not be loaded. Please try again later."));
            return;
        }
        this.books = data.books;
        if (!this.books.length) {
            this._renderMessage(_t("No Bible book has been loaded yet."));
            return;
        }
        this._renderBookMenu();

        const params = new URLSearchParams(window.location.search);
        const requested = this.books.find((book) => book.code === params.get("book"));
        const chapter = parseInt(params.get("chapter"), 10);
        if (requested) {
            await this._select(requested, this._clampChapter(requested, chapter) || 1);
        } else {
            await this._select(...this._defaultLocation());
        }
    },

    /**
     * Open on the passage the design shows, but never on an empty chapter: as
     * long as the whole Bible is not imported, fall back to whatever text the
     * database actually holds.
     *
     * @returns {[Object, number]} book and chapter to open on
     */
    _defaultLocation() {
        const preferred = this.books.find((book) => book.code === DEFAULT_BOOK_CODE);
        if (preferred && preferred.filled_chapters.includes(DEFAULT_CHAPTER)) {
            return [preferred, DEFAULT_CHAPTER];
        }
        const filled = this.books.find((book) => book.filled_chapters.length);
        if (filled) {
            return [filled, filled.filled_chapters[0]];
        }
        return [this.books[0], 1];
    },

    _clampChapter(book, chapter) {
        return chapter >= 1 && chapter <= book.chapter_count ? chapter : 0;
    },

    async _select(book, chapter) {
        this.currentBook = book;
        this.currentChapter = chapter;
        this._setSelectValue(".o_rhema_bible_book_toggle", book.name);
        this._setSelectValue(".o_rhema_bible_chapter_toggle", String(chapter));
        this._renderChapterMenu();
        this._updateUrl();

        const data = await rpc("/baiboly/chapter", { book_id: book.id, chapter });
        // A slower request for a chapter the visitor already navigated away from
        // must not overwrite what is on screen.
        if (this.currentBook !== book || this.currentChapter !== chapter) {
            return;
        }
        this.titleEl.textContent = _t("%(book)s Chapter %(chapter)s", {
            book: book.name,
            chapter,
        });
        this._renderVerses(data.verses);
    },

    async _search() {
        const input = this.el.querySelector(".o_rhema_bible_search_input");
        const query = input.value.trim();
        if (query.length < MIN_SEARCH_LENGTH) {
            if (this.currentBook) {
                await this._select(this.currentBook, this.currentChapter);
            }
            return;
        }
        const data = await rpc("/baiboly/search", { query });
        if (input.value.trim() !== query) {
            return;
        }
        this.titleEl.textContent = _t('Results for "%s"', query);
        this._renderResults(data.results, data.truncated);
    },

    _updateUrl() {
        const url = new URL(window.location);
        url.searchParams.set("book", this.currentBook.code);
        url.searchParams.set("chapter", this.currentChapter);
        window.history.replaceState({}, "", url);
    },

    //--------------------------------------------------------------------------
    // Rendering
    //--------------------------------------------------------------------------

    _setSelectValue(toggleSelector, value) {
        this.el.querySelector(`${toggleSelector} .o_rhema_bible_select_value`).textContent = value;
    },

    _makeOption(label, hasText) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "o_rhema_bible_option";
        option.textContent = label;
        if (hasText) {
            option.classList.add("o_rhema_bible_option_filled");
            option.title = _t("Text available");
        }
        return option;
    },

    _renderBookMenu() {
        this.bookMenuEl.replaceChildren();
        for (const [testament, label] of [
            ["old", _t("Old Testament")],
            ["new", _t("New Testament")],
        ]) {
            const books = this.books.filter((book) => book.testament === testament);
            if (!books.length) {
                continue;
            }
            const heading = document.createElement("div");
            heading.className = "o_rhema_bible_menu_heading";
            heading.textContent = label;
            this.bookMenuEl.appendChild(heading);
            for (const book of books) {
                const option = this._makeOption(book.name, book.filled_chapters.length);
                option.dataset.bookId = book.id;
                this.bookMenuEl.appendChild(option);
            }
        }
    },

    _renderChapterMenu() {
        this.chapterMenuEl.replaceChildren();
        const filled = new Set(this.currentBook.filled_chapters);
        for (let chapter = 1; chapter <= this.currentBook.chapter_count; chapter++) {
            const option = this._makeOption(String(chapter), filled.has(chapter));
            option.dataset.chapter = chapter;
            this.chapterMenuEl.appendChild(option);
        }
    },

    _renderVerses(verses) {
        if (!verses.length) {
            this._renderMessage(
                _t("This chapter has not been loaded yet."),
                _t("Chapters that already hold text are marked with a dot.")
            );
            return;
        }
        const list = document.createElement("div");
        list.className = "o_rhema_bible_verse_list";
        for (const verse of verses) {
            list.appendChild(this._makeVerse(verse.number, verse.text));
        }
        this.versesEl.replaceChildren(list);
    },

    _renderResults(results, truncated) {
        if (!results.length) {
            this._renderMessage(_t("No verse matches your search."));
            return;
        }
        const list = document.createElement("div");
        list.className = "o_rhema_bible_verse_list";
        for (const result of results) {
            const item = this._makeVerse(
                `${result.book_name} ${result.chapter}:${result.number}`,
                result.text
            );
            item.classList.add("o_rhema_bible_result");
            item.dataset.bookId = result.book_id;
            item.dataset.chapter = result.chapter;
            list.appendChild(item);
        }
        if (truncated) {
            const note = document.createElement("p");
            note.className = "o_rhema_bible_empty_hint text-center";
            note.textContent = _t("Only the first results are shown. Refine your search.");
            list.appendChild(note);
        }
        this.versesEl.replaceChildren(list);
    },

    _makeVerse(label, text) {
        const row = document.createElement("div");
        row.className = "o_rhema_bible_verse";
        const number = document.createElement("span");
        number.className = "o_rhema_bible_verse_number";
        number.textContent = label;
        const body = document.createElement("p");
        body.className = "o_rhema_bible_verse_text";
        body.textContent = text;
        row.append(number, body);
        return row;
    },

    _renderMessage(line, hint) {
        const empty = document.createElement("div");
        empty.className = "o_rhema_bible_empty d-flex flex-column align-items-center text-center";
        empty.innerHTML =
            '<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
            'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>';
        const first = document.createElement("p");
        first.className = "o_rhema_bible_empty_line";
        first.textContent = line;
        empty.appendChild(first);
        if (hint) {
            const second = document.createElement("p");
            second.className = "o_rhema_bible_empty_hint";
            second.textContent = hint;
            empty.appendChild(second);
        }
        this.versesEl.replaceChildren(empty);
    },

    //--------------------------------------------------------------------------
    // Handlers
    //--------------------------------------------------------------------------

    _onBookSelected(ev) {
        const book = this.books.find((b) => b.id === parseInt(ev.currentTarget.dataset.bookId, 10));
        this._clearSearch();
        this._select(book, book.filled_chapters[0] || 1);
    },

    _onChapterSelected(ev) {
        this._clearSearch();
        this._select(this.currentBook, parseInt(ev.currentTarget.dataset.chapter, 10));
    },

    _onSearchInput() {
        this._debouncedSearch();
    },

    _onResultSelected(ev) {
        const book = this.books.find((b) => b.id === parseInt(ev.currentTarget.dataset.bookId, 10));
        this._clearSearch();
        this._select(book, parseInt(ev.currentTarget.dataset.chapter, 10));
    },

    _clearSearch() {
        this.el.querySelector(".o_rhema_bible_search_input").value = "";
    },
});

publicWidget.registry.rhemaBibleReader = BibleReader;

export default BibleReader;
