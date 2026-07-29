from odoo import http
from odoo.http import request

SEARCH_LIMIT = 40


class RmBibleController(http.Controller):
    """JSON endpoints backing the Bible reader snippet.

    The reader is rendered client side so the snippet keeps working after the
    website builder flattens the page arch: only the static shell is ever saved,
    the book list and the verses always come from these routes.
    """

    @http.route('/baiboly/books', type='json', auth='public', website=True, readonly=True)
    def bible_books(self):
        books = request.env['rm.bible.book'].search([])
        chapters_with_text = books._chapters_with_text()
        return {
            'books': [{
                'id': book.id,
                'code': book.code,
                'name': book.name,
                'testament': book.testament,
                'chapter_count': book.chapter_count,
                'filled_chapters': chapters_with_text.get(book.id, []),
            } for book in books],
        }

    @http.route('/baiboly/chapter', type='json', auth='public', website=True, readonly=True)
    def bible_chapter(self, book_id, chapter):
        book = request.env['rm.bible.book'].browse(int(book_id)).exists()
        if not book:
            return {'verses': []}
        verses = request.env['rm.bible.verse'].search([
            ('book_id', '=', book.id),
            ('chapter', '=', int(chapter)),
        ])
        return {
            'book_id': book.id,
            'book_name': book.name,
            'chapter': int(chapter),
            'verses': [{'number': verse.number, 'text': verse.text} for verse in verses],
        }

    @http.route('/baiboly/search', type='json', auth='public', website=True, readonly=True)
    def bible_search(self, query):
        query = (query or '').strip()
        if len(query) < 3:
            return {'results': [], 'truncated': False}
        verses = request.env['rm.bible.verse'].search(
            [('text', 'ilike', query)], limit=SEARCH_LIMIT + 1,
        )
        return {
            'results': [{
                'book_id': verse.book_id.id,
                'book_name': verse.book_id.name,
                'chapter': verse.chapter,
                'number': verse.number,
                'text': verse.text,
            } for verse in verses[:SEARCH_LIMIT]],
            'truncated': len(verses) > SEARCH_LIMIT,
        }
