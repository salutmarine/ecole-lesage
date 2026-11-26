'use client'

import { useEffect, useId, useState, type FormEvent } from 'react'
import { noteMaxLength, type StudentNote } from '@/lib/student-notes'

const noteDate = new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Paris',
})

export default function StudentNotes({ bookingId, studentName }: { bookingId: string; studentName: string }) {
    const [open, setOpen] = useState(false)
    const panelId = useId()

    return (
        <div className="teacher_student_notes">
            <button
                className="btn secondary"
                type="button"
                aria-label={`Notes de suivi de ${studentName}`}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => setOpen(!open)}
            >
                Notes de suivi
            </button>
            <div id={panelId} hidden={!open}>
                {open && <NoteThread key={bookingId} bookingId={bookingId} />}
            </div>
        </div>
    )
}

function NoteThread({ bookingId }: { bookingId: string }) {
    const [notes, setNotes] = useState<StudentNote[] | null>(null)
    const [draft, setDraft] = useState('')
    const [loadError, setLoadError] = useState(false)
    const [saveError, setSaveError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        const controller = new AbortController()
        async function load() {
            try {
                const response = await fetch(`/api/teacher/student-notes?bookingId=${encodeURIComponent(bookingId)}`, {
                    cache: 'no-store',
                    signal: controller.signal,
                })
                if (!response.ok) throw Error()
                const history: StudentNote[] = await response.json()
                if (!controller.signal.aborted) setNotes(history)
            } catch {
                if (!controller.signal.aborted) setLoadError(true)
            }
        }
        void load()
        return () => controller.abort()
    }, [bookingId])

    async function addNote(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const text = draft.trim()
        if (!text || saving) return
        setSaving(true)
        setSaveError('')
        try {
            const response = await fetch('/api/teacher/student-notes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ bookingId, text }),
            })
            if (!response.ok) throw Error()
            const note: StudentNote = await response.json()
            setNotes((current) => [note, ...(current ?? [])])
            setDraft('')
        } catch {
            setSaveError('Impossible d’enregistrer la note. Réessayez.')
        } finally {
            setSaving(false)
        }
    }

    if (loadError) return <p role="alert">Impossible de charger les notes. Rouvrez les notes pour réessayer.</p>
    if (!notes) return <p role="status">Chargement des notes…</p>

    return (
        <>
            <form onSubmit={addNote}>
                <label>
                    Ajouter une note
                    <textarea
                        rows={3}
                        required
                        maxLength={noteMaxLength}
                        value={draft}
                        disabled={saving}
                        onChange={(event) => setDraft(event.target.value)}
                    />
                </label>
                {saveError && <p role="alert">{saveError}</p>}
                <button className="btn" type="submit" disabled={saving || !draft.trim()}>
                    {saving ? 'Enregistrement…' : 'Ajouter la note'}
                </button>
            </form>
            <div aria-live="polite">
                {notes.length ? (
                    <ul className="teacher_student_note_list">
                        {notes.map((note) => (
                            <li key={note.id}>
                                <strong>{note.authorName}</strong>{' · '}
                                <time className="muted" dateTime={note.createdAt}>
                                    {noteDate.format(new Date(note.createdAt))}
                                </time>
                                <p>{note.text}</p>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="muted">Aucune note de suivi.</p>
                )}
            </div>
        </>
    )
}
