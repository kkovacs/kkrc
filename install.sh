#!/bin/bash

# Change to own dir
cd "$(dirname "$0")" || exit 1

# Load environment
. /etc/os-release

# Asked to configure the OS too?
if [[ "$1" == "--os" ]]; then
	# Run script. (We are already in the right directory.)
	./other/setup-os.sh
fi

# .bashrc is a special case, since it usually exists. If it's not ours,
# rename it to .bashrc.orig
printf "Installing .bashrc: "
if [[ -L ~/.bashrc ]]; then
	printf "\033[00;32mOK:\033[00m No need to remove original .bashrc\n"
else
	printf "\033[00;33mINFO:\033[00m Renaming .bashrc to .bashrc.orig\n"
	mv ~/.bashrc ~/.bashrc.orig
fi

# Installs the softlinks in place.
mysoftlink() {
	local file="$1"
	local softlink="$2"

	printf "Installing %s: " "$file"

	if [[ -L "$softlink" ]]; then
		printf "\033[00;32mOK:\033[00m Your %s is already a soft link, nice!\n" "$softlink"
	else
		if [[ -e "$softlink" ]]; then
			printf "\033[00;31mWARNING: You have %s - please move it away.\033[00m\n" "$softlink"
		else
			ln -s ~/.kkrc/"$file" "$softlink"
			printf "\033[00;32mOK:\033[00m Installed.\n"
		fi
	fi
}

# Process all files/dirs
. ./kkrc-files

# XXX Remove this after a while: Older kkrc installs had editorconfig-vim and table-mode as a submodule.
rm -rf .vim/pack/kkrc/start/editorconfig-vim .git/modules/.vim/bundle/editorconfig-vim .vim/pack/kkrc/start/table-mode .git/modules/.vim/bundle/table-mode

# Update git submodules
echo "Updating git submodules:"
if [[ -e ~/.kkrc/.vim/pack/kkrc/start/vim-sensible/README.markdown ]]; then
	git submodule update --remote --merge
else
	git submodule update --init --depth 1
	# XXX Not using --recursive for now, because we don't need vim plugins' test-subrepos and stuff.
	#WAS: git submodule update --recursive --init
fi
