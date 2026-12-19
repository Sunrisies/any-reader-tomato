/**
 * 书架
 */

import { request } from '@/utils/request';

// 获取本地
export function getLocalBooks() {
  return request({
    method: 'post',
    url: 'bookshelf/list'
  });
}

export function openDir() {
  return request({
    method: 'post',
    url: 'bookshelf/open-dir'
  });
}

// 删除本地书(宿主会二次确认)
export function deleteLocalBook(path: string) {
  return request({
    method: 'post',
    url: 'bookshelf/delete',
    data: { path }
  });
}
