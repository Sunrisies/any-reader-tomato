/**
 * 番茄下载器(book.exe)
 */

import { request } from '@/utils/request';

export function getTomatoStatus() {
  return request({
    method: 'post',
    url: 'tomato/status',
    showMsg: false
  });
}

export function searchTomato(q: string) {
  return request({
    method: 'post',
    url: 'tomato/search',
    data: { q }
  });
}

export function previewTomato(bookId: string) {
  return request({
    method: 'post',
    url: 'tomato/preview',
    data: { bookId }
  });
}

export function downloadTomato(bookId: string, title: string) {
  return request({
    method: 'post',
    url: 'tomato/download',
    data: { bookId, title }
  });
}

export function listTomatoJobs() {
  return request({
    method: 'post',
    url: 'tomato/jobs',
    showMsg: false
  });
}

export function cancelTomatoJob(id: number) {
  return request({
    method: 'post',
    url: 'tomato/cancel',
    data: { id }
  });
}

export function listTomatoLibrary() {
  return request({
    method: 'post',
    url: 'tomato/library'
  });
}

// 删除任务记录(仅删列表记录, 不删文件; 宿主会二次确认)
export function deleteTomatoJob(id: number) {
  return request({
    method: 'post',
    url: 'tomato/job-delete',
    data: { id }
  });
}

// 本地书列表 + 章节数对比(refresh=true 时重新请求番茄最新章数)
export function getTomatoLocalBooks(refresh = false) {
  return request({
    method: 'post',
    url: 'tomato/local-books',
    data: { refresh },
    showMsg: false
  });
}

export function openTomatoFile(file: string) {
  return request({
    method: 'post',
    url: 'tomato/open',
    data: { file }
  });
}
