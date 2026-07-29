{
    'name': 'Rhema Madagascar Bible',
    'version': '18.0.1.0.0',
    'summary': 'Bible reader page and the book/verse content behind it',
    'description': """
Adds the /baiboly page of the Rhema Madagascar website: a reader that browses
Holy Scripture by book and chapter and searches across verses.

The text itself lives in the rm.bible.book and rm.bible.verse models, editable
from Website > Site > Content, so a full Bible can be imported without touching
the page. The module ships the 66 canonical books and the sample passages of the
design source (John 3 and Psalm 23).
""",
    'author': 'Henintsoa Moria aka Pops',
    'category': 'Custom/Rhema Mada',
    'depends': ['rm_base', 'website'],
    'data': [
        'security/ir.model.access.csv',
        'data/rm_bible_book_data.xml',
        'data/rm_bible_verse_data.xml',
        'views/rm_bible_views.xml',
        'views/bible_templates.xml',
        'views/snippets.xml',
    ],
    'assets': {
        'web.assets_frontend': [
            'rm_bible/static/src/scss/rm_bible.scss',
            'rm_bible/static/src/js/bible_reader.js',
        ],
    },
    'installable': True,
    'application': False,
    'license': 'LGPL-3',
}
