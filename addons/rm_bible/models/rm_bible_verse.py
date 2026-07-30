from odoo import _, api, fields, models
from odoo.exceptions import ValidationError


class RmBibleVerse(models.Model):
    _name = 'rm.bible.verse'
    _description = 'Bible Verse'
    _order = 'book_id, chapter, number'
    _rec_name = 'reference'

    book_id = fields.Many2one(
        'rm.bible.book', string='Book', required=True, ondelete='cascade', index=True,
    )
    chapter = fields.Integer(required=True, default=1)
    number = fields.Integer(string='Verse', required=True, default=1)
    text = fields.Text(required=True, translate=True)
    testament = fields.Selection(related='book_id.testament', store=True)
    reference = fields.Char(compute='_compute_reference')

    _sql_constraints = [
        ('verse_uniq', 'unique(book_id, chapter, number)',
         "This verse already exists for that book and chapter."),
        ('chapter_positive', 'CHECK(chapter > 0)', "The chapter number must be positive."),
        ('number_positive', 'CHECK(number > 0)', "The verse number must be positive."),
    ]

    @api.depends('book_id.name', 'chapter', 'number')
    def _compute_reference(self):
        for record in self:
            record.reference = '%s %s:%s' % (
                record.book_id.name or '', record.chapter, record.number,
            )

    @api.constrains('chapter', 'book_id')
    def _check_chapter_in_book(self):
        for record in self:
            if record.chapter > record.book_id.chapter_count:
                raise ValidationError(_(
                    "%(book)s does not have a chapter %(chapter)s.",
                    book=record.book_id.name,
                    chapter=record.chapter,
                ))
