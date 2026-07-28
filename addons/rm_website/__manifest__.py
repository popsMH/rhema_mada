{
    'name': 'Rhema Madagascar Website',
    'version': '18.0.1.0.14',
    'summary': 'Custom header and footer templates for the Rhema Madagascar website',
    'description': """
Adds a Rhema Madagascar branded header and footer, selectable from the website
builder's Header/Footer Template option, alongside the standard Odoo templates.
""",
    'author': 'Henintsoa Moria aka Pops',
    'category': 'Custom/Rhema Mada',
    'depends': ['rm_base', 'website'],
    'data': [
        'views/header_templates.xml',
        'views/footer_templates.xml',
        'views/snippet_options.xml',
    ],
    'assets': {
        'web.assets_frontend': [
            'rm_website/static/src/scss/rm_website.scss',
        ],
    },
    'installable': True,
    'application': False,
    'license': 'LGPL-3',
}
