# RUDI Manager

Node.js version: see `.nvmrc` (Node 26).

# Unit tests

npm run testCI

# Dev

## Install

npm ci
cd front-angular; npm ci

## Run

# Backend in watch mode (restarts on changes in back/, console/ and run-rudinode-manager.js)
npm run server:linux        # or: npm run server:win
npm run front               # front-end dev server

# Backend with the custom config and database (watch mode)
npm start

# Prod

npm ci
npm run start:prod
