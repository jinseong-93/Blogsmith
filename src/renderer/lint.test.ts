// 원고 검수 self-check. 실행: npm test
import test from 'node:test'
import assert from 'node:assert/strict'
import { findMediaInBody } from './lint.ts'

test('본문 매체명 감지 — 하단 "출처:" 줄은 제외, 중복 제거', () => {
  const article =
    '비즈니스포스트 보도에 따르면 30대는 늘었어요.\n비즈니스포스트 기준이에요.\n\n출처: 동아일보 외'
  assert.deepEqual(findMediaInBody(article, ['동아일보', '비즈니스포스트', '비즈니스포스트']), [
    '비즈니스포스트',
  ])
})

test('매체명이 하단 줄에만 있으면 경고 없음', () => {
  assert.deepEqual(findMediaInBody('국가데이터처에 따르면 줄었어요.\n\n출처: 동아일보 외', ['동아일보']), [])
})
