;(() => {
  const q = s => document.querySelector(s), $ = id => document.getElementById(id)
  const el = (tag, props) => Object.assign(document.createElement(tag), props)
  const audio = q('audio'), ring = q('.profile__border'), viewer = $('story-viewer'), modal = $('admin-modal')
  const form = $('settings-form'), status = $('save-status')
  const TEXT = { welcome: '.site-welcome', name: '.profile__name', bio: '.profile__profession', subtitle: '.projects__subtitle', title: '.projects__title' }
  const STATS = ['years', 'followers', 'performance'], LINKS = ['facebook', 'instagram', 'github', 'messenger', 'whatsapp']
  const numbers = [...document.querySelectorAll('.profile__info-number')], boxes = [...document.querySelectorAll('.skills__box')]
  const photos = { profile: $('profile-photo'), cover: $('cover-photo') }
  const textNode = key => key === 'name' ? q(TEXT.name).firstChild : q(TEXT[key])
  const sample = [...$('album-grid').children]
  const current = {}
  Object.keys(TEXT).forEach(k => { current[k] = textNode(k).textContent.trim() })
  STATS.forEach((k, i) => { current[k] = numbers[i].textContent })
  LINKS.forEach(k => { current[k] = q(`[data-link="${k}"]`)?.getAttribute('href') || '' })
  current.link = q('.projects__button').getAttribute('href')
  boxes.forEach((b, i) => { current[`skills${i}`] = [...b.querySelectorAll('.skills__data')]
    .map(d => `${d.querySelector('h3').textContent}: ${d.querySelector('span').textContent}`).join('\n') })
  let data = { stories: [], albums: [] }, repo = '', token = '', index = 0, timer

  /* show */
  const skill = line => {
    const [title, level = ''] = line.split(':')
    const item = el('div', { className: 'skills__data' }), text = el('div')
    text.append(el('h3', { className: 'skills__name', textContent: title.trim() }), el('span', { className: 'skills__level', textContent: level.trim() }))
    item.append(el('i', { className: 'ri-checkbox-circle-line' }), text)
    return item
  }
  const gallery = album => {
    const box = el('div', { className: 'gallery' }), close = el('button', { className: 'story-close', textContent: '×' })
    close.onclick = () => box.remove()
    box.append(close, el('h2', { textContent: album.title }), ...album.photos.map(src => el('img', { src, alt: album.title })))
    document.body.append(box)
  }
  const row = (label, remove) => {
    const item = el('div', { className: 'admin-row' }), del = el('button', { type: 'button', textContent: 'Delete' })
    del.onclick = () => confirm('Delete this?') && run(remove)
    item.append(el('span', { textContent: label }), del)
    return item
  }
  const firstCard = q('.projects__card')
  const projectCard = p => {
    const card = firstCard.cloneNode(true)
    card.classList.add('extra-project')
    const img = card.querySelector('.projects__img'); img.src = p.image; img.alt = p.title
    card.querySelector('.projects__subtitle').textContent = p.title
    card.querySelector('.projects__title').textContent = p.text
    const a = card.querySelector('.projects__button'); a.hidden = !p.link; a.href = p.link || '#'
    return card
  }
  const show = () => {
    const projects = data.projects || []
    document.querySelectorAll('.extra-project').forEach(c => c.remove())
    $('projects').append(...projects.map(projectCard))
    $('project-list').replaceChildren(...projects.map(p => row(p.title, async () => {
      await change(d => { d.projects = d.projects.filter(x => x.id !== p.id) })
      await removeFiles([p.image])
    })))
    const value = k => data[k] ?? current[k]
    Object.keys(TEXT).forEach(k => { textNode(k).textContent = (value(k) || current[k]) + (k === 'name' ? ' ' : '') })
    q(TEXT.bio).style.whiteSpace = 'pre-line'
    STATS.forEach((k, i) => { numbers[i].textContent = value(k) || current[k] })
    document.querySelectorAll('[data-link]').forEach(a => {
      const href = value(a.dataset.link)
      a.hidden = !href; if (href) a.href = href
    })
    q('.projects__button').href = value('link')
    boxes.forEach((box, i) => {
      const lines = (value(`skills${i}`) || '').split('\n').filter(l => l.trim())
      const group = el('div', { className: 'skills__group' })
      group.append(...lines.map(skill)); box.replaceChildren(group)
    })
    for (const [k, img] of Object.entries(photos)) img.src = data[k] || img.dataset.default
    if (data.project) q('.projects__img').src = data.project
    const track = data.music || 'devil.mp3'
    if (audio.getAttribute('src') !== track) audio.src = track
    ring.classList.toggle('has-story', data.stories.length > 0)
    $('active-badge').hidden = data.active === false
    $('story-list').replaceChildren(...data.stories.map(s => row(s.caption || 'Story', async () => {
      await change(d => { d.stories = d.stories.filter(x => x.src !== s.src) })
      await removeFiles([s.src])
    })))
    const albums = data.albums
    $('album-count').textContent = `${albums.length || sample.length} album(s)`
    $('album-grid').replaceChildren(...(albums.length ? albums.map(a => {
      const card = el('article', { className: 'album-card' }), info = el('div', { className: 'album-card-info' })
      info.append(el('h3', { textContent: a.title }), el('span', { textContent: `${a.photos.length} photo(s)` }))
      card.append(el('img', { src: a.photos[0] || 'xprofile.jpg', alt: a.title }), info)
      card.onclick = () => gallery(a)
      return card
    }) : sample))
    $('upload-album').replaceChildren(...albums.map(a => new Option(a.title, a.id)))
    $('admin-album-list').replaceChildren(...albums.map(a => row(a.title, async () => {
      await change(d => { d.albums = d.albums.filter(x => x.id !== a.id) })
      await removeFiles(a.photos)
    })))
  }

  /* GitHub */
  const gh = async (path, method = 'GET', body) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, cache: 'no-store', body: body && JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    })
    if (!res.ok) throw new Error(res.status === 401 ? 'Wrong or expired token.' : `GitHub error ${res.status}. Check repo name and token permission.`)
    return res.json()
  }
  const encode = buffer => {
    const bytes = new Uint8Array(buffer)
    let out = ''
    for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768))
    return btoa(out)
  }
  const readData = async () => {
    const file = await gh('/contents/data.json')
    const json = new TextDecoder().decode(Uint8Array.from(atob(file.content.replace(/\n/g, '')), c => c.charCodeAt(0)))
    return { sha: file.sha, value: JSON.parse(json) }
  }
  // Always edit the newest copy, so an older page never overwrites later changes
  const change = async edit => {
    const { sha, value } = await readData()
    edit(value)
    await gh('/contents/data.json', 'PUT', { message: 'Update site', sha, content: encode(new TextEncoder().encode(JSON.stringify(value, null, 2))) })
    data = value; show()
  }
  const upload = async (file, isMusic) => {
    if (isMusic && file.size > 10 * 1024 * 1024) throw new Error('Music must be under 10 MB.')
    const video = file.type === 'video/mp4' ? 'mp4' : file.type === 'video/webm' ? 'webm' : ''
    if (video && file.size > 10 * 1024 * 1024) throw new Error('Video must be under 10 MB.')
    const blob = isMusic || video ? file : await new Promise(async (done, fail) => {
      try { (await resizeImage(file, 1280)).toBlob(done, 'image/jpeg', .82) } catch (e) { fail(e) }
    })
    const path = `media/${Date.now()}-${Math.floor(Math.random() * 1e6)}.${isMusic ? 'mp3' : video || 'jpg'}`
    await gh(`/contents/${path}`, 'PUT', { message: 'Add file', content: encode(await blob.arrayBuffer()) })
    return path
  }
  const removeFiles = async paths => {
    for (const path of paths) {
      try { await gh(`/contents/${path}`, 'DELETE', { message: 'Remove file', sha: (await gh(`/contents/${path}`)).sha }) } catch {}
    }
  }
  const run = async work => {
    status.textContent = 'Saving...'
    try { await work(); status.textContent = 'Saved. Visitors see it in 1-2 minutes.' }
    catch (e) { status.textContent = e.message }
  }
  let busy = false
  const onSubmit = (id, work) => $(id).addEventListener('submit', async e => {
    e.preventDefault()
    if (busy) return
    busy = true
    await run(async () => { await work(e.target) })
    busy = false
  })
  const link = (name, value) => {
    const v = value.trim()
    if (!v) return ''
    if (name === 'whatsapp' && /^\+?[\d\s()-]+$/.test(v)) return `https://wa.me/${v.replace(/\D/g, '').replace(/^01/, '8801')}`
    return /^https?:\/\//i.test(v) ? v : `https://${v}`
  }

  const host = location.hostname
  $('admin-repo').value = host.endsWith('.github.io') ? `${host.split('.')[0]}/${location.pathname.split('/')[1] || host}` : ''
  onSubmit('admin-login-form', async () => {
    repo = $('admin-repo').value.trim(); token = $('admin-token').value.trim()
    $('login-status').textContent = 'Checking...'
    try { data = (await readData()).value } catch (e) { $('login-status').textContent = e.message; throw e }
    show()
    for (const k of [...Object.keys(TEXT), ...STATS, ...LINKS, 'link', 'skills0', 'skills1']) form.elements[k].value = data[k] ?? current[k]
    form.elements.active.checked = data.active !== false
    $('admin-token').value = ''; $('login-status').textContent = ''
    $('admin-login').hidden = true; $('admin-dashboard').hidden = false
  })
  onSubmit('settings-form', async () => {
    const next = { active: form.elements.active.checked }
    for (const k of [...Object.keys(TEXT), ...STATS, 'skills0', 'skills1']) next[k] = form.elements[k].value.trim()
    for (const k of [...LINKS, 'link']) next[k] = link(k, form.elements[k].value)
    const old = []
    for (const k of ['profile', 'cover', 'project', 'music']) {
      const file = form.elements[k].files[0]
      if (!file) continue
      next[k] = await upload(file, k === 'music')
      if (data[k]) old.push(data[k])
    }
    await change(d => Object.assign(d, next))
    // The photo Facebook shows when the link is shared
    if (next.profile) {
      const { sha } = await gh('/contents/share.jpg')
      const blob = await (await resizeImage(form.elements.profile.files[0], 1200))
      const jpg = await new Promise(done => blob.toBlob(done, 'image/jpeg', .82))
      await gh('/contents/share.jpg', 'PUT', { message: 'Update share photo', sha, content: encode(await jpg.arrayBuffer()) })
    }
    await removeFiles(old)
    form.querySelectorAll('[type=file]').forEach(i => { i.value = '' })
  })
  onSubmit('story-form', async f => {
    const src = await upload($('story-file').files[0])
    const caption = $('story-text').value.trim()
    await change(d => { d.stories.push({ src, caption }) }); f.reset()
  })
  onSubmit('project-form', async f => {
    const image = await upload($('project-file').files[0])
    const project = { id: String(Date.now()), image, title: $('project-name').value.trim(), text: $('project-text').value.trim(), link: link('link', $('project-url').value) }
    await change(d => { d.projects = [...(d.projects || []), project] }); f.reset()
  })
  onSubmit('album-create-form', async f => {
    const title = $('new-album-title').value.trim()
    await change(d => { d.albums.push({ id: String(Date.now()), title, photos: [] }) }); f.reset()
  })
  onSubmit('photo-upload-form', async f => {
    const id = $('upload-album').value
    if (!id) throw new Error('Create an album first.')
    for (const file of $('photo-files').files) {
      const src = await upload(file)
      await change(d => { d.albums.find(a => a.id === id).photos.push(src) })
    }
    f.reset()
  })
  $('admin-logout').onclick = () => { token = ''; $('admin-dashboard').hidden = true; $('admin-login').hidden = false }
  $('admin-open').onclick = () => modal.classList.add('is-open')
  $('admin-close').onclick = () => modal.classList.remove('is-open')

  /* stories */
  const video = $('story-video')
  const close = () => { clearTimeout(timer); video.pause(); viewer.hidden = true; if (resume) audio.play().catch(() => {}); resume = false }
  let resume = false
  const open = i => {
    clearTimeout(timer)
    const story = data.stories[i]
    if (!story) return close()
    index = i; viewer.hidden = false
    $('story-bars').replaceChildren(...data.stories.map((_, n) => el('i', { className: n < i ? 'done' : n === i ? 'now' : '' })))
    const isVideo = /\.(mp4|webm)$/.test(story.src)
    video.pause(); video.hidden = !isVideo; $('story-image').hidden = isVideo
    if (isVideo) {
      if (!audio.paused) { resume = true; audio.pause() }
      $('story-bars').children[i].className = 'done'
      video.src = story.src; video.onended = () => open(i + 1)
      video.play().catch(() => {})
    } else $('story-image').src = story.src
    $('story-caption').textContent = story.caption
    if (!isVideo) timer = setTimeout(() => open(i + 1), 5000)
  }
  ring.onclick = () => data.stories.length ? open(0) : alert('No story right now.')
  viewer.onclick = e => e.target.closest('#story-close') ? close() : open(e.clientX < innerWidth / 3 ? Math.max(0, index - 1) : index + 1)

  /* clock, data, music */
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true })
  const tick = () => { $('dhaka-time').textContent = clock.format(new Date()) }
  tick(); setInterval(tick, 1000)
  fetch(`data.json?t=${Date.now()}`).then(r => r.json()).then(d => { data = d; show() }).catch(() => {}).finally(() => {
    audio.play().catch(() => {
      // Browser blocked sound: start on the first touch, without any extra screen
      document.addEventListener('click', e => { if (e.target !== audio) audio.play().catch(() => {}) }, { once: true })
    })
  })
})()
