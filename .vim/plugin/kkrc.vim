" KKovacs's .vimrc file

" I hated backup files ever since Turbo Pascal started making them
set nobackup
" If I wanted things to be the legacy VI way, I wouldn't be using VIM
set nocompatible
" I like to look ahead when I search
set incsearch
" I like to see what I found
set hlsearch
" I like to see the pair of any braces
set showmatch
" I usually edit C-like code (C, PHP, JAVA, etc)
set autoindent
" In block mode I like to move beyond line endings
set virtualedit=block
" Anyone who doesn't use UTF-8 in the 21th century should be shot
set encoding=utf8
" Turn on wildmenu in Ex mode
set wildmenu
set wildmode=list:longest
" Always have a status line
set laststatus=2
" Cursor position is in the statusline
set noruler
" Mode lines are the best
set modeline
" Show normal-mode commands as typed
set showcmd
" No cursor line
set nocursorline
" No viminfo
set viminfo=
" Don't ruin my carefully opened/closed folds when searching. I can use <space> (defined later) to peek.
set foldopen=hor,insert,undo
" Mouse handling is default on
set mouse=a
" So the stronger encryption never gets frogotten
" Also I can't believe CentOS software is so ANCIENT

if has('cryptv') && v:version >= 704
	set cryptmethod=blowfish
endif
if has('cryptv') && v:version >= 730
	set cryptmethod=blowfish2
endif
if v:version >= 802 && has("sodium")
	" First set the older version
	set cryptmethod=xchacha20
	" Then try to set the newer v2, but don't always show and error it in case it fails (XXX unfortunately there is no test for the feature)
	silent! set cryptmethod=xchacha20v2
endif

" Since 9.1, editorconfig is bundled with vim, but not enabled by default.
" (Neovim has it built-in; silent! keeps vim usable if the runtime pack is missing)
if !has('nvim') && v:version >= 901
	silent! packadd editorconfig
endif

" Allow filetype plugin loading
filetype plugin indent on

" p and P should split vertically, since we're all widescreen now
let g:netrw_preview=1

" Open a new tab with netrw explorer
nmap <silent> _ :Texplore<cr>

" Open a netrw window, OR reuse the previous (so cursor is in the right place).
nmap <silent> - :execute exists("w:netrw_rexlocal")?":Rexplore":":Explore"<cr>

" I like to scroll the screen and advance the cursor at the same time
map <c-j> j<c-e>
map <c-k> k<c-y>

" GUI tab navigation
nmap <silent> <c-tab> :tabnext<cr>
nmap <silent> <s-c-tab> :tabprevious<cr>

" Next pane
map <c-w><tab> <c-w>w

" My little calculator
map <leader>= viW"zyA = <esc>"=<c-r>z<cr>p

" cd into current file's directory for this buffer only (!)
nmap <leader>c :lchdir <c-r>=expand('%:p:h')<cr><cr>
" cd into current file's directory globally
nmap <leader>C :chdir <c-r>=expand('%:p:h')<cr><cr>

" Turn on "list" display
nmap <silent> <leader>l :setlocal list<cr>
" Turn off list display
nmap <silent> <leader>L :setlocal nolist<cr>

" Turn on paste
nmap <silent> <leader>p :setlocal paste<cr>
" Turn off paste
nmap <silent> <leader>P :setlocal nopaste<cr>

" Turn on free cursor movement
nmap <silent> <leader>v :setlocal virtualedit=all<cr>
" Turn off free cursor movement
nmap <silent> <leader>V :setlocal virtualedit=block<cr>

" Turn on expandtab
nmap <silent> <leader>e :setlocal expandtab<cr>
" Turn off expandtab
nmap <silent> <leader>E :setlocal noexpandtab<cr>

" Turn on nowrap
nmap <silent> <leader>w :setlocal nowrap<cr>
" Turn off expandtab
nmap <silent> <leader>W :setlocal wrap<cr>

" Force filetype to wdiff (was markdown, but that gets properly auto-recognized nowadays)
nmap <silent> <leader>d :set filetype=wdiff<cr>
" Re-run filetype autodetection (not reliable...)
nmap <silent> <leader>D :doautocmd FileType<cr>

" Turn on mouse
nmap <silent> <leader>m :set mouse=a<cr>
" Turn off mouse
nmap <silent> <leader>M :set mouse=<cr>

" Turn on relativenumber
nmap <silent> <leader>r :set relativenumber<cr>
" Turn off relativenumber
nmap <silent> <leader>R :set norelativenumber<cr>

" Turn on scrollbind
nmap <silent> <leader>s :set scrollbind<cr>
" Turn off scrollbind
nmap <silent> <leader>S :set noscrollbind<cr>

" Manual TableModeRealign, for when I want to use TableMode without using it's special mode
nmap <leader>tf :TableModeRealign<cr>:TableEvalFormulaLine<cr>

" Toggle Tagbar
nmap <leader>tb :TagbarToggle<cr>

" switch to N char tabs (useful when browsing inelegant code)
nmap <leader>2 :setlocal sw=2 ts=2<cr>
nmap <leader>4 :setlocal sw=4 ts=4<cr>
nmap <leader>8 :setlocal sw=8 ts=8<cr>

" Insert a line with the date (used in project notes)
nmap <leader>dt O# <C-R>=strftime("%Y-%m-%d")<cr><esc><cr>

" Better next/prev tab
nmap <silent> <c-n> :tabnext<cr>
nmap <silent> <c-p> :tabprevious<cr>
nmap <silent> <leader>, :tabmove -1<cr>
nmap <silent> <leader>. :tabmove +1<cr>
nmap <leader>x :close<cr>

" Buffer navigation
nmap <silent> <leader>[ :bprevious<cr>
nmap <silent> <leader>] :bnext<cr>

" Highlight the word under the color with 4 different colors.
nmap <silent> <leader>h1 :call matchadd("Highlight1", expand("<cword>"))<cr>
nmap <silent> <leader>h2 :call matchadd("Highlight2", expand("<cword>"))<cr>
nmap <silent> <leader>h3 :call matchadd("Highlight3", expand("<cword>"))<cr>
nmap <silent> <leader>h4 :call matchadd("Highlight4", expand("<cword>"))<cr>
nmap <silent> <leader>h5 :call matchadd("Highlight5", expand("<cword>"))<cr>
nmap <silent> <leader>h6 :call matchadd("Highlight6", expand("<cword>"))<cr>
nmap <silent> <leader>h7 :call matchadd("Highlight7", expand("<cword>"))<cr>
nmap <silent> <leader>h8 :call matchadd("Highlight8", expand("<cword>"))<cr>
nmap <silent> <leader>h9 :call matchadd("Highlight9", expand("<cword>"))<cr>
" Clear all highlights
nmap <silent> <leader>h0 :call clearmatches()<cr>

" Clear all highlights
nmap <silent> <leader>/ :nohlsearch<cr>

" Folding: Map Space to recursive fold toggle to help browsing around
nmap <space> za
" Folding: Map Shift+Space to zA, which opens/closes a whole function/chapter.
nmap <s-space> zA
" Folding: Map "+" to zA, which opens/closes a whole function/chapter.
nmap + zA

" GUI, colors, other extras
" Needed for Base16
let base16colorspace=256
set background=dark
"colorscheme kk-base16-colors
syn on
if has("gui_running")
	" nvim-qt doesn't have GUI tabs anyway
	if !has('nvim')
		set guioptions=e
	endif

	" OS-specific stuff, like fonts
	" if has("gui_macvim")
	if has("gui_gtk")
		" pass
	elseif has("gui_win32")
		" Font available since Vista
		set guifont=Consolas:h13
		" Terminal-like paste of system clipboard
		imap <c-a-v> <c-r>+
		nmap <c-a-v> "+p
		" Start maximized
		autocmd GUIEnter * simalt ~x
	else
		" Hopefully Mac OS X
		" XXX Didn't find a way to detect nvim-qt...
		set guifont=Monaco:h13
	endif
endif

" Vim 8.1's new terminal mode is really exciting.
" But it needs a better get-back-to-command-mode key, let's use double-ESC
if has('terminal')
	tmap <esc><esc> <c-\><c-N>
	nmap <leader><leader> :vertical below terminal<cr>
	nmap <leader>\| :tab terminal<cr>
endif

" Statusline with a few useful items, but still lightweight (no plugins!)
set statusline=%n%m%h%r\ %f\ [%{strlen(&fenc)?&fenc:'none'},%{&ff}]\ %{&list?'LIST\ ':''}%{&linebreak?'TEXTMODE\ ':''}%{&scrollbind?'SCROLLBIND\ ':''}%{&scrollbind?'SCROLLBIND\ ':''}%{&expandtab?'EXPANDTAB\ ':''}%{&wrap?'':'NOWRAP\ '}%{&paste?'PASTE\ ':''}%{&virtualedit=='all'?'VIRTUALEDIT\ ':''}%{strlen(&mouse)?'MOUSE\ ':''}%y%=C:%c%V\ L:%l/%L\ %p%%

" A win against the old frenemy, DoMatchParen
" highlight MatchParen cterm=underline,bold ctermbg=none ctermfg=red gui=underline,bold guibg=NONE guifg=red

" Jump to last position in files, even when opened by :Lexplore
autocmd BufReadPost * exe "normal! g`\""

" Disable starting a comment after Enter
autocmd FileType * setlocal formatoptions-=c formatoptions-=r formatoptions-=o

" Fix YAML to 2-space
autocmd FileType yaml setlocal ts=2 sts=2 sw=2 expandtab

" Fenced languages for markdown
let g:markdown_fenced_languages=['yaml', 'json', 'xml', 'python', 'bash', 'sh', 'javascript', 'js=javascript', 'c', 'go', 'golang=go', 'java', 'sql']

" Markdown folding: best of both worlds:
" Let's do folding of .md files...
let g:markdown_folding=1
" ...but don't just collapse everything on load.
autocmd FileType markdown setlocal foldlevel=99

" Jupyter notebook inspiration - send commands into tmux.
" XXX: "open -a iTerm" is Mac-specific
" Send current line
nmap <silent> S :silent .w !sed 's/^\t//' \| tmux load-buffer -b jupyter - ; open -a iTerm ; tmux paste-buffer -d -b jupyter<cr>
" Send visual selection (line-wise)
" HACK: The Home/End hack is to avoid not being able to pass a range to :silent.
vmap <silent> S :<home>silent <end>w !sed 's/^\t//' \| tmux load-buffer -b jupyter - ; open -a iTerm ; tmux paste-buffer -d -b jupyter<cr>

" Highlight "todo" markers in markdown
autocmd FileType markdown syn match Todo "\<XXX\>"

" Color markdown headings by level
"autocmd FileType markdown syn match markdownH1 "^# \zs"
"autocmd FileType markdown syn match markdownH2 "^## \zs"
"autocmd FileType markdown syn match markdownH3 "^### \zs"
"autocmd FileType markdown syn match markdownH4 "^#### \zs"
"autocmd FileType markdown syn match markdownH5 "^##### \zs"
"autocmd FileType markdown syn match markdownH6 "^###### \zs"
" Use space to mark files in netrw
autocmd FileType netrw nmap <buffer> <space> mf
" H1 & H2 inverse, the remainder are basic colors, from more prominent to more subtle
highlight markdownH1 ctermbg=243 guibg=#666666 ctermfg=15 guifg=#ffffff
highlight markdownH2 ctermbg=238 guibg=#333333 ctermfg=7 guifg=#AAAAAA
highlight markdownH3 ctermfg=71 guifg=#5faf5f
highlight markdownH4 ctermfg=63 guifg=#605df6
highlight markdownH5 ctermfg=24 guifg=#255e87
highlight markdownH6 ctermfg=23 guifg=#295f5e

" *** AI: Github Copilot ***
" https://github.com/github/copilot.vim
"
" Disable by default, because I don't want my everything uploaded. Enable with: ":Copilot enable"
let g:copilot_enabled = v:false
" Enable
nmap <leader>g :Copilot enable<cr>
" Disable
nmap <leader>G :Copilot disable<cr>
" Status
nmap <leader><c-g> :Copilot status<cr>

" *** AI: vim-ollama ***
" https://github.com/gergap/vim-ollama
"
" Disable by default
let g:ollama_enabled = 0
" Enable
nmap <leader>o :Ollama enable<cr>
" Disable
nmap <leader>O :Ollama disable<cr>
" Status
nmap <leader><c-o> :Ollama config<cr>

" *** AI: vim-ai ***
" https://github.com/gergap/vim-ollama
"
"  git clone --depth 1 https://github.com/madox2/vim-ai.git ~/.vim/pack/kkrc/start/vim-ai
"
" Config file
let g:vim_ai_roles_config_file = '~/.vim/ai-models.ini'"
" Chat with default model
map <leader>a :AIC<cr>
" Force stop chat (used to be ctrl-c, but was changed for some reason)
nmap <leader>A :AIStopChat<cr>
